// 纯逻辑：同步负载构造/解析、冲突决策。不依赖 Pinia 与 Supabase，便于单测。

export const SYNC_VERSION = 1

/** 将两个 store 的当前数据打包为同步负载（与导出 JSON 结构一致）。 */
export function buildPayload(points, decisions) {
  return {
    version: SYNC_VERSION,
    points: {
      pointRules: points.pointRules,
      dailyRecords: points.dailyRecords,
      specialDays: points.specialDays,
    },
    decisions: decisions.decisions,
  }
}

/** 从同步负载中抽取可直接写回 store 的字段。 */
export function extractPayload(payload) {
  return {
    pointRules: payload?.points?.pointRules || [],
    dailyRecords: payload?.points?.dailyRecords || [],
    specialDays: payload?.points?.specialDays || [],
    decisions: payload?.decisions || [],
  }
}

/**
 * 决定本次同步该做什么。
 *
 * @param {{ dirty: boolean, localModifiedAt: number, lastSyncAt: number }} local
 * @param {{ updatedAt: number } | null} remote 云端行，无记录时为 null
 * @returns {'push' | 'pull' | 'none'}
 *
 * 规则：
 * - 云端无记录 → push（首次上传）
 * - 本地未修改 → 云端比上次同步新则 pull，否则 none
 * - 双方都改过 → 按最后写入者胜出（比较本地修改时间与云端更新时间）
 * - 云端自上次同步后未变 → push（本地更优）
 */
export function resolveSync(local, remote) {
  if (!remote) return 'push'
  if (!local.dirty) {
    return remote.updatedAt > local.lastSyncAt ? 'pull' : 'none'
  }
  if (remote.updatedAt > local.lastSyncAt) {
    return local.localModifiedAt > remote.updatedAt ? 'push' : 'pull'
  }
  return 'push'
}
