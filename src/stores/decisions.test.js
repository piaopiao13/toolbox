import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useDecisionsStore } from './decisions'

describe('Decisions Store', () => {
  let store

  beforeEach(() => {
    setActivePinia(createPinia())
    store = useDecisionsStore()
  })

  function createDecision(name = '测试决策') {
    return store.addDecision(name)
  }

  describe('CRUD', () => {
    it('创建决策', () => {
      const d = store.addDecision('买手机')
      expect(store.decisions).toHaveLength(1)
      expect(d.name).toBe('买手机')
      expect(d.id).toBeTruthy()
      expect(d.dimensions).toEqual([])
      expect(d.options).toEqual([])
    })

    it('更新决策', () => {
      const d = createDecision()
      store.updateDecision(d.id, { name: '新名称' })
      expect(store.decisions[0].name).toBe('新名称')
    })

    it('删除决策', () => {
      const d = createDecision()
      store.deleteDecision(d.id)
      expect(store.decisions).toHaveLength(0)
    })
  })

  describe('dimensions', () => {
    it('添加维度', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      expect(d.dimensions).toHaveLength(1)
      expect(d.dimensions[0].name).toBe('价格')
      expect(d.dimensions[0].weight).toBe(5)
      expect(d.dimensions[0].maxScore).toBe(5)
    })

    it('添加维度时为已有选项设置默认评分 0', () => {
      const d = createDecision()
      store.addOption(d.id, 'A')
      store.addDimension(d.id, { name: '价格', weight: 5 })
      expect(d.options[0].scores[d.dimensions[0].id]).toBe(0)
    })

    it('添加维度时为已有选项初始化 details 条目', () => {
      const d = createDecision()
      store.addOption(d.id, 'A')
      store.addDimension(d.id, { name: '价格', weight: 5 })
      expect(d.options[0].details[d.dimensions[0].id]).toBe('')
    })

    it('更新维度', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      store.updateDimension(d.id, d.dimensions[0].id, { weight: 8 })
      expect(d.dimensions[0].weight).toBe(8)
    })

    it('删除维度时清理选项中的对应评分', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      const dimId = d.dimensions[0].id
      store.addOption(d.id, 'A')
      store.setScore(d.id, d.options[0].id, dimId, 3)
      store.removeDimension(d.id, dimId)
      expect(d.dimensions).toHaveLength(0)
      expect(d.options[0].scores[dimId]).toBeUndefined()
    })

    it('重排维度', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: 'A' })
      store.addDimension(d.id, { name: 'B' })
      store.reorderDimensions(d.id, 0, 1)
      expect(d.dimensions.map((x) => x.name)).toEqual(['B', 'A'])
    })
  })

  describe('options', () => {
    it('添加选项', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      store.addOption(d.id, '手机A')
      expect(d.options).toHaveLength(1)
      expect(d.options[0].name).toBe('手机A')
      expect(d.options[0].scores).toEqual({ [d.dimensions[0].id]: 0 })
    })

    it('添加选项时初始化 details 字段', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      store.addOption(d.id, '手机A')
      expect(d.options[0].details).toBeDefined()
      expect(d.options[0].details[d.dimensions[0].id]).toBe('')
    })

    it('更新选项名称', () => {
      const d = createDecision()
      store.addOption(d.id, '旧名称')
      store.updateOptionName(d.id, d.options[0].id, '新名称')
      expect(d.options[0].name).toBe('新名称')
    })

    it('删除选项', () => {
      const d = createDecision()
      store.addOption(d.id, 'A')
      store.removeOption(d.id, d.options[0].id)
      expect(d.options).toHaveLength(0)
    })

    it('重排选项', () => {
      const d = createDecision()
      store.addOption(d.id, 'A')
      store.addOption(d.id, 'B')
      store.reorderOptions(d.id, 0, 1)
      expect(d.options.map((o) => o.name)).toEqual(['B', 'A'])
    })
  })

  describe('details', () => {
    it('setDetail 设置选项的维度备注', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      store.addOption(d.id, '手机A')
      const dimId = d.dimensions[0].id
      const optId = d.options[0].id
      store.setDetail(d.id, optId, dimId, '¥3999')
      expect(d.options[0].details[dimId]).toBe('¥3999')
    })

    it('setDetail 兼容无 details 字段的旧数据', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      const dimId = d.dimensions[0].id
      store.addOption(d.id, '旧手机')
      d.options[0].details = undefined
      store.setDetail(d.id, d.options[0].id, dimId, '旧型号')
      expect(d.options[0].details[dimId]).toBe('旧型号')
    })

    it('删除维度时清理 details', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5 })
      const dimId = d.dimensions[0].id
      store.addOption(d.id, 'A')
      store.setDetail(d.id, d.options[0].id, dimId, '¥3999')
      store.removeDimension(d.id, dimId)
      expect(d.options[0].details[dimId]).toBeUndefined()
    })
  })

  describe('getWeightedScores', () => {
    it('正确计算加权总分', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '价格', weight: 5, maxScore: 5 })
      store.addDimension(d.id, { name: '性能', weight: 4, maxScore: 5 })
      store.addDimension(d.id, { name: '外观', weight: 3, maxScore: 5 })
      store.addDimension(d.id, { name: '续航', weight: 2, maxScore: 5 })

      store.addOption(d.id, '手机A')
      store.addOption(d.id, '手机B')

      // 手机A: 价格=4, 性能=5, 外观=3, 续航=4
      const optA = d.options[0]
      store.setScore(d.id, optA.id, d.dimensions[0].id, 4)
      store.setScore(d.id, optA.id, d.dimensions[1].id, 5)
      store.setScore(d.id, optA.id, d.dimensions[2].id, 3)
      store.setScore(d.id, optA.id, d.dimensions[3].id, 4)

      // 手机B: 价格=3, 性能=4, 外观=5, 续航=3
      const optB = d.options[1]
      store.setScore(d.id, optB.id, d.dimensions[0].id, 3)
      store.setScore(d.id, optB.id, d.dimensions[1].id, 4)
      store.setScore(d.id, optB.id, d.dimensions[2].id, 5)
      store.setScore(d.id, optB.id, d.dimensions[3].id, 3)

      const scores = store.getWeightedScores(d.id)
      // 手机A: (4×5 + 5×4 + 3×3 + 4×2) / (5+4+3+2) = 57/14 ≈ 4.07
      expect(scores[0].score).toBe(4.07)
      expect(scores[0].optionName).toBe('手机A')
      // 手机B: (3×5 + 4×4 + 5×3 + 3×2) / 14 = 52/14 ≈ 3.71
      expect(scores[1].score).toBe(3.71)
    })

    it('无维度或无选项时返回空数组', () => {
      const d = createDecision()
      expect(store.getWeightedScores(d.id)).toEqual([])

      store.addDimension(d.id, { name: '价格', weight: 5 })
      expect(store.getWeightedScores(d.id)).toEqual([])
    })

    it('总权重为 0 时得分为 0', () => {
      const d = createDecision()
      store.addDimension(d.id, { name: '无用', weight: 0 })
      store.addOption(d.id, 'A')
      const scores = store.getWeightedScores(d.id)
      expect(scores[0].score).toBe(0)
    })
  })
})
