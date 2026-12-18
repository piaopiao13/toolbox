import { describe, it, expect } from 'vitest'
import { parseHandwriteText, parseDateLine } from './handwrite'

const rules = [
  { id: 'r1', name: '阅读', unitType: 'per_task' },
  { id: 'r2', name: '阅读书籍', unitType: 'per_task' },
  { id: 'r3', name: '跑步', unitType: 'per_time' },
  { id: 'r4', name: '实战', unitType: 'per_task', aliases: ['用AIXXXX'] },
  { id: 'r5', name: '洗洗洗', unitType: 'per_task', aliases: ['洗碗'] },
]

describe('parseDateLine', () => {
  it('解析完整日期', () => {
    expect(parseDateLine('2026-12-18', 2026)).toBe('2026-12-18')
    expect(parseDateLine('2026/1/8', 2026)).toBe('2026-01-08')
    expect(parseDateLine('2026年12月18日', 2026)).toBe('2026-12-18')
  })

  it('解析月日并补全年份', () => {
    expect(parseDateLine('12月18日', 2026)).toBe('2026-12-18')
    expect(parseDateLine('12.18', 2026)).toBe('2026-12-18')
    expect(parseDateLine('3-5', 2026)).toBe('2026-03-05')
  })

  it('非日期返回 null', () => {
    expect(parseDateLine('阅读 3次', 2026)).toBeNull()
    expect(parseDateLine('30分钟', 2026)).toBeNull()
  })
})

describe('parseHandwriteText', () => {
  it('解析按次规则（带单位）', () => {
    const { items, unmatched } = parseHandwriteText('阅读 3次', rules, '2026-12-18')
    expect(unmatched).toEqual([])
    expect(items).toHaveLength(1)
    expect(items[0].rule.id).toBe('r1')
    expect(items[0].count).toBe(3)
    expect(items[0].date).toBe('2026-12-18')
  })

  it('按次规则省略数量默认 1', () => {
    const { items } = parseHandwriteText('阅读', rules, '2026-12-18')
    expect(items[0].count).toBe(1)
  })

  it('解析按时间规则（分钟/小时）', () => {
    const { items } = parseHandwriteText('跑步 30分钟\n跑步 1小时', rules, '2026-12-18')
    expect(items[0].durationMinutes).toBe(30)
    expect(items[1].durationMinutes).toBe(60)
  })

  it('按时间规则裸数字按分钟', () => {
    const { items } = parseHandwriteText('跑步 30', rules, '2026-12-18')
    expect(items[0].durationMinutes).toBe(30)
  })

  it('提取备注', () => {
    const { items } = parseHandwriteText('阅读 3次 三体', rules, '2026-12-18')
    expect(items[0].note).toBe('三体')
  })

  it('最长规则名优先匹配', () => {
    const { items } = parseHandwriteText('阅读书籍 2次', rules, '2026-12-18')
    expect(items[0].rule.id).toBe('r2')
  })

  it('日期行切换后续条目日期', () => {
    const text = '2026-12-18\n阅读 3次\n12月19日\n跑步 30分钟'
    const { items } = parseHandwriteText(text, rules, '2026-12-18')
    expect(items[0].date).toBe('2026-12-18')
    expect(items[1].date).toBe('2026-12-19')
  })

  it('无法匹配的行进入 unmatched', () => {
    const { items, unmatched } = parseHandwriteText('阅读 3次\n随便写点', rules, '2026-12-18')
    expect(items).toHaveLength(1)
    expect(unmatched).toEqual(['随便写点'])
  })

  it('忽略行首项目符号', () => {
    const { items } = parseHandwriteText('- 阅读 2次\n• 跑步 20分钟', rules, '2026-12-18')
    expect(items[0].count).toBe(2)
    expect(items[1].durationMinutes).toBe(20)
  })

  it('空文本返回空结果', () => {
    expect(parseHandwriteText('', rules, '2026-12-18')).toEqual({ items: [], unmatched: [] })
  })

  it('通过手写别名匹配规则（按次）', () => {
    const { items, unmatched } = parseHandwriteText('洗碗 2次', rules, '2026-12-18')
    expect(unmatched).toEqual([])
    expect(items).toHaveLength(1)
    expect(items[0].rule.id).toBe('r5')
    expect(items[0].count).toBe(2)
  })

  it('别名后正确提取数量与备注', () => {
    const { items } = parseHandwriteText('用AIXXXX 5次 强化学习', rules, '2026-12-18')
    expect(items[0].rule.id).toBe('r4')
    expect(items[0].count).toBe(5)
    expect(items[0].note).toBe('强化学习')
  })

  it('按时规则也可通过别名匹配', () => {
    const rules2 = [...rules, { id: 'r6', name: '健身', unitType: 'per_time', aliases: ['撸铁'] }]
    const { items } = parseHandwriteText('撸铁 30分钟', rules2, '2026-12-18')
    expect(items[0].rule.id).toBe('r6')
    expect(items[0].durationMinutes).toBe(30)
  })
})
