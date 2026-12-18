import { describe, it, expect } from 'vitest'
import { buildPayload, extractPayload, resolveSync, SYNC_VERSION } from './sync'

describe('buildPayload', () => {
  it('打包 points 与 decisions 数据', () => {
    const points = { pointRules: [{ id: 'r1' }], dailyRecords: [{ id: 'd1' }], specialDays: [{ date: '2026-01-01' }] }
    const decisions = { decisions: [{ id: 'dec1' }] }
    const payload = buildPayload(points, decisions)

    expect(payload.version).toBe(SYNC_VERSION)
    expect(payload.points.pointRules).toEqual([{ id: 'r1' }])
    expect(payload.points.dailyRecords).toEqual([{ id: 'd1' }])
    expect(payload.points.specialDays).toEqual([{ date: '2026-01-01' }])
    expect(payload.decisions).toEqual([{ id: 'dec1' }])
  })
})

describe('extractPayload', () => {
  it('解析完整负载', () => {
    const payload = {
      points: { pointRules: [1], dailyRecords: [2], specialDays: [3] },
      decisions: [4],
    }
    expect(extractPayload(payload)).toEqual({
      pointRules: [1],
      dailyRecords: [2],
      specialDays: [3],
      decisions: [4],
    })
  })

  it('缺字段时回退为空数组', () => {
    expect(extractPayload(null)).toEqual({ pointRules: [], dailyRecords: [], specialDays: [], decisions: [] })
    expect(extractPayload({})).toEqual({ pointRules: [], dailyRecords: [], specialDays: [], decisions: [] })
  })
})

describe('resolveSync', () => {
  const remote = (updatedAt) => ({ updatedAt })

  it('云端无记录 → push', () => {
    expect(resolveSync({ dirty: false, localModifiedAt: 0, lastSyncAt: 0 }, null)).toBe('push')
  })

  it('本地未改、云端更新 → pull', () => {
    expect(resolveSync({ dirty: false, localModifiedAt: 100, lastSyncAt: 100 }, remote(200))).toBe('pull')
  })

  it('本地未改、云端无更新 → none', () => {
    expect(resolveSync({ dirty: false, localModifiedAt: 100, lastSyncAt: 200 }, remote(200))).toBe('none')
  })

  it('本地已改、云端未变 → push', () => {
    expect(resolveSync({ dirty: true, localModifiedAt: 300, lastSyncAt: 200 }, remote(200))).toBe('push')
  })

  it('双方已改、本地更新 → push（最后写入者胜出）', () => {
    expect(resolveSync({ dirty: true, localModifiedAt: 500, lastSyncAt: 200 }, remote(400))).toBe('push')
  })

  it('双方已改、云端更新 → pull', () => {
    expect(resolveSync({ dirty: true, localModifiedAt: 300, lastSyncAt: 200 }, remote(400))).toBe('pull')
  })
})
