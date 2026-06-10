import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { usePointsStore } from './points'

function makeRule(overrides = {}) {
  return {
    name: '测试规则',
    points: 2,
    unitType: 'per_task',
    category: '学习',
    ...overrides,
  }
}

describe('Points Store', () => {
  let store

  beforeEach(() => {
    setActivePinia(createPinia())
    store = usePointsStore()
  })

  describe('addRule', () => {
    it('添加规则并自动分配 id 和 sortOrder', () => {
      store.addRule(makeRule({ name: '跑步' }))
      expect(store.pointRules).toHaveLength(1)
      expect(store.pointRules[0].name).toBe('跑步')
      expect(store.pointRules[0].id).toBeTruthy()
      expect(store.pointRules[0].enabled).toBe(true)
      expect(store.pointRules[0].sortOrder).toBe(0)
    })

    it('sortOrder 按添加顺序递增', () => {
      store.addRule(makeRule({ name: 'A' }))
      store.addRule(makeRule({ name: 'B' }))
      store.addRule(makeRule({ name: 'C' }))
      expect(store.pointRules.map((r) => r.sortOrder)).toEqual([0, 1, 2])
    })
  })

  describe('updateRule', () => {
    it('更新规则字段', () => {
      store.addRule(makeRule({ name: '旧名称' }))
      const id = store.pointRules[0].id
      store.updateRule(id, { name: '新名称', points: 5 })
      expect(store.pointRules[0].name).toBe('新名称')
      expect(store.pointRules[0].points).toBe(5)
    })
  })

  describe('deleteRule', () => {
    it('删除规则', () => {
      store.addRule(makeRule())
      expect(store.pointRules).toHaveLength(1)
      store.deleteRule(store.pointRules[0].id)
      expect(store.pointRules).toHaveLength(0)
    })
  })

  describe('reorderRules', () => {
    it('重排规则并更新 sortOrder', () => {
      store.addRule(makeRule({ name: 'A' }))
      store.addRule(makeRule({ name: 'B' }))
      store.addRule(makeRule({ name: 'C' }))
      store.reorderRules(0, 2)
      expect(store.pointRules.map((r) => r.name)).toEqual(['B', 'C', 'A'])
      expect(store.pointRules.map((r) => r.sortOrder)).toEqual([0, 1, 2])
    })
  })

  describe('sortedRules', () => {
    it('按 sortOrder 排序', () => {
      store.addRule(makeRule({ name: 'C' }))
      store.addRule(makeRule({ name: 'A' }))
      store.addRule(makeRule({ name: 'B' }))
      store.pointRules[0].sortOrder = 2
      store.pointRules[1].sortOrder = 0
      store.pointRules[2].sortOrder = 1
      expect(store.sortedRules.map((r) => r.name)).toEqual(['A', 'B', 'C'])
    })

    it('缺少 sortOrder 的旧数据排到末尾', () => {
      store.addRule(makeRule({ name: '新规则' }))
      // Simulate old data without sortOrder
      store.pointRules.push({
        id: 'old-1', name: '旧规则', points: 1, unitType: 'per_task',
        category: '', enabled: true, createdAt: '2024-01-01',
      })
      const names = store.sortedRules.map((r) => r.name)
      expect(names[names.length - 1]).toBe('旧规则')
    })
  })

  describe('calcEarnedPoints (via addRecord)', () => {
    it('per_task 模式：积分 × 次数 × 倍率', () => {
      store.addRule(makeRule({ name: '整理房间', points: 1, unitType: 'per_task' }))
      const ruleId = store.pointRules[0].id
      const record = store.addRecord({ date: '2026-06-10', ruleId, count: 3 })
      expect(record.earnedPoints).toBe(3) // 1 × 3 × 1
    })

    it('per_time 模式：积分 × (分钟/单位) × 倍率', () => {
      store.addRule(makeRule({ name: '上网课', points: 1, unitType: 'per_time', unitMinutes: 15 }))
      const ruleId = store.pointRules[0].id
      const record = store.addRecord({ date: '2026-06-10', ruleId, durationMinutes: 45 })
      expect(record.earnedPoints).toBe(3) // 1 × (45/15) × 1
    })

    it('浮点结果舍入到 1 位小数', () => {
      // 1 × (10/15) × 1 = 0.666... → 0.7
      store.addRule(makeRule({ name: '短时间', points: 1, unitType: 'per_time', unitMinutes: 15 }))
      const ruleId = store.pointRules[0].id
      const record = store.addRecord({ date: '2026-06-10', ruleId, durationMinutes: 10 })
      expect(record.earnedPoints).toBe(0.7)
    })
  })

  describe('special day multiplier', () => {
    it('周末自动应用 1.5x', () => {
      store.addRule(makeRule({ name: '跑步', points: 2, unitType: 'per_task' }))
      const ruleId = store.pointRules[0].id
      // 2026-06-13 is Saturday
      const record = store.addRecord({ date: '2026-06-13', ruleId, count: 1 })
      expect(record.earnedPoints).toBe(3) // 2 × 1 × 1.5
    })

    it('手动特殊日覆盖周末倍率', () => {
      store.addSpecialDay({ date: '2026-06-13', multiplier: 2, label: '特殊' })
      store.addRule(makeRule({ name: '跑步', points: 2, unitType: 'per_task' }))
      const ruleId = store.pointRules[0].id
      const record = store.addRecord({ date: '2026-06-13', ruleId, count: 1 })
      expect(record.earnedPoints).toBe(4) // 2 × 1 × 2
    })
  })

  describe('getDatePoints', () => {
    it('计算某天总积分', () => {
      store.addRule(makeRule({ name: 'A', points: 2 }))
      store.addRule(makeRule({ name: 'B', points: 3 }))
      store.addRecord({ date: '2026-06-10', ruleId: store.pointRules[0].id, count: 1 })
      store.addRecord({ date: '2026-06-10', ruleId: store.pointRules[1].id, count: 1 })
      expect(store.getDatePoints('2026-06-10')).toBe(5.0)
    })

    it('无记录时返回 0', () => {
      expect(store.getDatePoints('2026-01-01')).toBe(0)
    })
  })

  describe('getMonthData', () => {
    it('返回月度汇总数据', () => {
      store.addRule(makeRule({ name: '整理', points: 1, category: '家务' }))
      store.addRule(makeRule({ name: '学习', points: 2, category: '学习' }))
      store.addRecord({ date: '2026-06-10', ruleId: store.pointRules[0].id, count: 3 })
      store.addRecord({ date: '2026-06-15', ruleId: store.pointRules[1].id, count: 2 })

      const month = store.getMonthData(2026, 6)
      expect(month.totalPoints).toBe(7.0)
      expect(month.categoryPoints['家务']).toBe(3.0)
      expect(month.categoryPoints['学习']).toBe(4.0)
      expect(month.daily).toHaveLength(30)
    })
  })

  describe('updateRecord', () => {
    it('修改记录后重新计算积分', () => {
      store.addRule(makeRule({ name: '任务', points: 2, unitType: 'per_task' }))
      const ruleId = store.pointRules[0].id
      const record = store.addRecord({ date: '2026-06-10', ruleId, count: 1 })
      expect(record.earnedPoints).toBe(2)

      store.updateRecord(record.id, { count: 5 })
      const updated = store.dailyRecords[0]
      expect(updated.earnedPoints).toBe(10)
    })
  })
})
