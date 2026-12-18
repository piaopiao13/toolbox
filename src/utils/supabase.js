// 表名与 supabase/setup.sql 保持一致
const TABLE = 'user_data'

let client = null
let clientKey = null

/**
 * 获取（或按需创建）Supabase 客户端。
 * `@supabase/supabase-js` 通过动态 import 按需加载，避免打进主包；
 * 未配置同步的用户首次访问不会下载该库。配置变化时会重建客户端，否则复用单例。
 * @param {{ url: string, anonKey: string }|null} config
 */
export async function getSupabaseClient(config) {
  if (!config || !config.url || !config.anonKey) return null
  const key = `${config.url}|${config.anonKey}`
  if (client && clientKey === key) return client

  const { createClient } = await import('@supabase/supabase-js')
  // 并发调用时避免重复创建
  if (client && clientKey === key) return client

  client = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storageKey: 'toolbox_supabase_auth',
    },
  })
  clientKey = key
  return client
}

async function requireClient(config) {
  const c = await getSupabaseClient(config)
  if (!c) throw new Error('尚未配置 Supabase 连接信息')
  return c
}

// ---- Auth ----
export async function signUp(config, email, password) {
  const c = await requireClient(config)
  return c.auth.signUp({ email, password })
}

export async function signIn(config, email, password) {
  const c = await requireClient(config)
  return c.auth.signInWithPassword({ email, password })
}

export async function signOut(config) {
  const c = await requireClient(config)
  return c.auth.signOut()
}

export async function getSession(config) {
  const c = await requireClient(config)
  const { data } = await c.auth.getSession()
  return data.session
}

export async function onAuthStateChange(config, callback) {
  const c = await requireClient(config)
  return c.auth.onAuthStateChange((event, session) => callback(event, session))
}

// ---- 数据读写 ----
/**
 * 拉取当前用户同步在云端的数据。
 * @returns {Promise<{ data: object, updatedAt: number } | null>}
 */
export async function fetchRemote(config, userId) {
  const c = await requireClient(config)
  const { data, error } = await c
    .from(TABLE)
    .select('data, updated_at')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  return { data: data.data, updatedAt: data.updated_at }
}

/**
 * 将完整数据上传到云端，updated_at 使用客户端毫秒时间戳（多端最后写入者胜出）。
 */
export async function pushRemote(config, userId, payload, updatedAt) {
  const c = await requireClient(config)
  const { error } = await c.from(TABLE).upsert(
    { user_id: userId, data: payload, updated_at: updatedAt },
    { onConflict: 'user_id' },
  )
  if (error) throw error
}

/**
 * 订阅当前用户数据行的实时变更（需在 SQL 中将表加入 realtime publication）。
 * @returns {Promise<import('@supabase/supabase-js').RealtimeChannel>} 订阅通道，可用 channel.unsubscribe() 取消。
 */
export async function subscribeRemote(config, userId, onRowChange) {
  const c = await requireClient(config)
  const channel = c.channel(`sync:${userId}`)
  const handler = (payload) => onRowChange(payload.new)
  const filter = { schema: 'public', table: TABLE, filter: `user_id=eq.${userId}` }
  channel.on('postgres_changes', { event: 'INSERT', ...filter }, handler)
  channel.on('postgres_changes', { event: 'UPDATE', ...filter }, handler)
  return channel.subscribe()
}
