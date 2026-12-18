import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { usePointsStore } from './points'
import { useDecisionsStore } from './decisions'
import {
  signUp as supabaseSignUp,
  signIn as supabaseSignIn,
  signOut as supabaseSignOut,
  getSession,
  fetchRemote,
  pushRemote,
  subscribeRemote,
} from '../utils/supabase'
import { buildPayload, extractPayload, resolveSync } from '../utils/sync'

export const useSyncStore = defineStore('sync', () => {
  const pointsStore = usePointsStore()
  const decisionsStore = useDecisionsStore()

  // ---- 配置与同步元数据（持久化）----
  // 内置默认配置：publishable key 可公开（数据安全由 RLS 保证），换设备/浏览器无需再填。
  // 用户仍可在「数据管理」页覆盖（重新配置）。
  const supabaseUrl = ref('https://qmmrbjrunpbacqiaxbfg.supabase.co')
  const supabaseAnonKey = ref('sb_publishable_FjBAlPLb8SQSzohRo6lyAw_HYeDrL9J')
  const autoSync = ref(false)
  const lastSyncAt = ref(0) // 上次成功同步时云端对应的更新时间（毫秒）
  const dirty = ref(false) // 本地是否有未同步的修改
  const localModifiedAt = ref(0) // 本地最后一次修改时间（毫秒）

  // ---- 运行时状态（不持久化）----
  const user = ref(null) // { id, email }
  const status = ref('idle') // idle | syncing | error
  const lastMessage = ref('')
  const applyingRemote = ref(false)

  const config = computed(() =>
    supabaseUrl.value.trim() && supabaseAnonKey.value.trim()
      ? { url: supabaseUrl.value.trim(), anonKey: supabaseAnonKey.value.trim() }
      : null,
  )
  const configured = computed(() => !!config.value)
  const isLoggedIn = computed(() => !!user.value)
  const lastSyncText = computed(() =>
    lastSyncAt.value ? new Date(lastSyncAt.value).toLocaleString() : '从未同步',
  )

  function setStatus(s, message = '') {
    status.value = s
    if (message) lastMessage.value = message
  }

  function setConfig(url, anonKey) {
    supabaseUrl.value = url
    supabaseAnonKey.value = anonKey
  }

  // ---- 认证 ----
  async function restoreSession() {
    if (!config.value) {
      user.value = null
      return null
    }
    const session = await getSession(config.value)
    user.value = session?.user
      ? { id: session.user.id, email: session.user.email }
      : null
    return session
  }

  function afterAuth(authedUser) {
    user.value = { id: authedUser.id, email: authedUser.email }
    setStatus('idle')
    if (autoSync.value) {
      startRealtime().catch(() => {})
      // 登录后立即收敛一次，让新设备拿到云端已有数据
      smartSync().catch(() => {})
    }
  }

  async function doSignUp(email, password) {
    setStatus('syncing')
    const { data, error } = await supabaseSignUp(config.value, email, password)
    if (error) throw error
    if (data.session) {
      afterAuth(data.user)
      return { needConfirm: false }
    }
    setStatus('idle')
    return { needConfirm: true }
  }

  async function doSignIn(email, password) {
    setStatus('syncing')
    const { data, error } = await supabaseSignIn(config.value, email, password)
    if (error) throw error
    afterAuth(data.user)
  }

  async function doSignOut() {
    stopRealtime()
    if (config.value) {
      await supabaseSignOut(config.value).catch(() => {})
    }
    user.value = null
    setStatus('idle', '已退出登录')
  }

  // ---- 脏标记 ----
  function markDirty() {
    if (applyingRemote.value) return
    localModifiedAt.value = Date.now()
    dirty.value = true
    scheduleAutoPush()
  }

  // ---- 应用远端数据 ----
  function applyRemote(payload, updatedAt) {
    const { pointRules, dailyRecords, specialDays, decisions } = extractPayload(payload)
    applyingRemote.value = true
    try {
      pointsStore.pointRules = pointRules
      pointsStore.dailyRecords = dailyRecords
      pointsStore.specialDays = specialDays
      decisionsStore.decisions = decisions
    } finally {
      applyingRemote.value = false
    }
    lastSyncAt.value = updatedAt
    localModifiedAt.value = updatedAt
    dirty.value = false
  }

  // ---- 推送 ----
  async function pushPayload() {
    if (!config.value || !user.value) throw new Error('尚未登录')
    const now = Date.now()
    const payload = buildPayload(pointsStore, decisionsStore)
    await pushRemote(config.value, user.value.id, payload, now)
    lastSyncAt.value = now
    // 推送期间若又产生了本地修改，则保留脏标记，等待下一次同步
    if (localModifiedAt.value <= now) {
      localModifiedAt.value = now
      dirty.value = false
    }
  }

  // ---- 同步操作 ----
  async function smartSync() {
    if (!config.value || !user.value) throw new Error('请先登录')
    setStatus('syncing')
    try {
      const remote = await fetchRemote(config.value, user.value.id)
      const action = resolveSync(
        { dirty: dirty.value, localModifiedAt: localModifiedAt.value, lastSyncAt: lastSyncAt.value },
        remote,
      )
      if (action === 'push') {
        await pushPayload()
        setStatus('idle', '已同步（本地 → 云端）')
        return 'push'
      }
      if (action === 'pull') {
        applyRemote(remote.data, remote.updatedAt)
        setStatus('idle', '已同步（云端 → 本地）')
        return 'pull'
      }
      setStatus('idle', '已是最新，无需同步')
      return 'none'
    } catch (e) {
      setStatus('error', e.message)
      throw e
    }
  }

  async function forcePush() {
    if (!config.value || !user.value) throw new Error('请先登录')
    setStatus('syncing')
    try {
      await pushPayload()
      setStatus('idle', '已推送本地数据到云端')
    } catch (e) {
      setStatus('error', e.message)
      throw e
    }
  }

  async function forcePull() {
    if (!config.value || !user.value) throw new Error('请先登录')
    setStatus('syncing')
    try {
      const remote = await fetchRemote(config.value, user.value.id)
      if (!remote) {
        setStatus('idle', '云端暂无数据')
        return
      }
      applyRemote(remote.data, remote.updatedAt)
      setStatus('idle', '已拉取云端数据覆盖本地')
    } catch (e) {
      setStatus('error', e.message)
      throw e
    }
  }

  // ---- 自动同步 ----
  let pushTimer = null
  function scheduleAutoPush() {
    if (!autoSync.value || !isLoggedIn.value) return
    if (pushTimer) clearTimeout(pushTimer)
    pushTimer = setTimeout(async () => {
      pushTimer = null
      try {
        await pushPayload()
      } catch (e) {
        setStatus('error', e.message)
      }
    }, 3000)
  }

  let channel = null
  let realtimeSeq = 0
  async function startRealtime() {
    if (!config.value || !user.value) return
    stopRealtime()
    const seq = realtimeSeq
    const ch = await subscribeRemote(config.value, user.value.id, (row) => {
      const remoteUpdatedAt = row?.updated_at
      if (!remoteUpdatedAt || remoteUpdatedAt <= lastSyncAt.value) return
      if (!dirty.value) {
        applyRemote(row.data, remoteUpdatedAt)
      }
      // 本地有未同步修改时，交给下一次 smartSync 按「最后写入者胜出」处理
    })
    // 等待期间若被再次 start/stop，则丢弃本次结果
    if (seq !== realtimeSeq) {
      ch.unsubscribe().catch(() => {})
      return
    }
    channel = ch
  }

  function stopRealtime() {
    realtimeSeq++
    if (channel) {
      channel.unsubscribe().catch(() => {})
      channel = null
    }
  }

  function setAutoSync(value) {
    autoSync.value = value
    if (value && isLoggedIn.value) startRealtime().catch(() => {})
    else stopRealtime()
  }

  // ---- 订阅本地变更，标记脏数据 ----
  let subscribed = false
  function subscribeStores() {
    if (subscribed) return
    subscribed = true
    pointsStore.$subscribe(() => markDirty())
    decisionsStore.$subscribe(() => markDirty())
  }

  async function initEngine() {
    subscribeStores()
    if (!config.value) return
    await restoreSession().catch(() => {})
    if (autoSync.value && isLoggedIn.value) {
      startRealtime().catch(() => {})
      if (dirty.value) scheduleAutoPush()
    }
  }

  return {
    supabaseUrl,
    supabaseAnonKey,
    autoSync,
    lastSyncAt,
    dirty,
    localModifiedAt,
    user,
    status,
    lastMessage,
    config,
    configured,
    isLoggedIn,
    lastSyncText,
    setConfig,
    restoreSession,
    doSignUp,
    doSignIn,
    doSignOut,
    smartSync,
    forcePush,
    forcePull,
    setAutoSync,
    initEngine,
    markDirty,
  }
}, {
  persist: {
    key: 'toolbox_sync',
    storage: localStorage,
    paths: ['supabaseUrl', 'supabaseAnonKey', 'autoSync', 'lastSyncAt', 'dirty', 'localModifiedAt'],
  },
})
