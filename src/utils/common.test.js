import { describe, it, expect } from 'vitest'
import { getTagType, generateId } from './common'

describe('getTagType', () => {
  it('返回正确的标签类型', () => {
    expect(getTagType('家务')).toBe('warning')
    expect(getTagType('学习')).toBe('primary')
    expect(getTagType('运动')).toBe('success')
    expect(getTagType('健康')).toBe('danger')
    expect(getTagType('工作')).toBe('')
  })

  it('未知分类返回 info', () => {
    expect(getTagType('娱乐')).toBe('info')
    expect(getTagType(undefined)).toBe('info')
    expect(getTagType('')).toBe('info')
  })
})

describe('generateId', () => {
  it('生成非空字符串', () => {
    const id = generateId()
    expect(id).toBeTruthy()
    expect(typeof id).toBe('string')
  })

  it('连续生成不重复', () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateId()))
    expect(ids.size).toBe(100)
  })
})
