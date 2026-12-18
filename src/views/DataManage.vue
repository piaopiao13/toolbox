<template>
  <div class="page-container">
    <h2 style="margin-bottom: 24px;">数据管理</h2>

    <el-card class="section-card">
      <template #header>
        <span>多端同步（Supabase）</span>
      </template>

      <el-collapse style="margin-bottom: 16px;">
        <el-collapse-item title="如何配置（首次使用必读）" name="guide">
          <ol class="guide-list">
            <li>注册并登录 <a href="https://supabase.com" target="_blank" rel="noopener">Supabase</a>，新建一个项目。</li>
            <li>在控制台左侧 <b>SQL Editor</b> 中执行下方脚本（创建数据表与权限）。</li>
            <li>打开 <b>Project Settings → API</b>，复制 <b>Project URL</b> 和 <b>anon public key</b>，填入下方并保存。</li>
            <li>填写邮箱与密码，点击「注册」创建账号（或「登录」已有账号）。</li>
            <li>各设备登录同一账号即可同步；打开「自动同步」可在修改后自动上传、并实时拉取他端变更。</li>
          </ol>
          <div style="display: flex; align-items: center; gap: 8px; margin: 8px 0 4px;">
            <b>SQL 初始化脚本</b>
            <el-button size="small" @click="copySql">复制脚本</el-button>
          </div>
          <pre class="sql-block">{{ SETUP_SQL }}</pre>
        </el-collapse-item>
      </el-collapse>

      <!-- 配置连接 -->
      <div v-if="!syncStore.configured || editingConfig">
        <el-form label-width="120px" @submit.prevent>
          <el-form-item label="Project URL">
            <el-input v-model="configForm.url" placeholder="https://xxxx.supabase.co" />
          </el-form-item>
          <el-form-item label="anon key">
            <el-input v-model="configForm.anonKey" type="textarea" :rows="2" placeholder="anon public key" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="saveConfig">保存配置</el-button>
            <el-button v-if="syncStore.configured" @click="cancelEditConfig">取消</el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 未登录 -->
      <div v-else-if="!syncStore.isLoggedIn">
        <el-form label-width="80px" @submit.prevent>
          <el-form-item label="邮箱">
            <el-input v-model="authForm.email" type="email" placeholder="you@example.com" />
          </el-form-item>
          <el-form-item label="密码">
            <el-input v-model="authForm.password" type="password" show-password placeholder="至少 6 位" @keyup.enter="handleSignIn" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="syncStore.status === 'syncing'" @click="handleSignIn">登录</el-button>
            <el-button :loading="syncStore.status === 'syncing'" @click="handleSignUp">注册</el-button>
            <el-button link type="primary" @click="startEditConfig">重新配置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <!-- 已登录 -->
      <div v-else>
        <el-descriptions :column="2" border style="margin-bottom: 16px;">
          <el-descriptions-item label="账号">{{ syncStore.user.email }}</el-descriptions-item>
          <el-descriptions-item label="最近同步">{{ syncStore.lastSyncText }}</el-descriptions-item>
          <el-descriptions-item label="同步状态">
            <el-tag :type="statusTagType" size="small">{{ statusText }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="本地修改">
            <el-tag :type="syncStore.dirty ? 'warning' : 'success'" size="small">
              {{ syncStore.dirty ? '有未同步修改' : '已全部同步' }}
            </el-tag>
          </el-descriptions-item>
        </el-descriptions>

        <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center; margin-bottom: 16px;">
          <el-button type="primary" :loading="syncStore.status === 'syncing'" @click="handleSmartSync">
            <el-icon><Refresh /></el-icon>
            立即同步
          </el-button>
          <el-button :loading="syncStore.status === 'syncing'" @click="handleForcePush">
            <el-icon><Top /></el-icon>
            推送到云端
          </el-button>
          <el-button :loading="syncStore.status === 'syncing'" @click="handleForcePull">
            <el-icon><Bottom /></el-icon>
            从云端拉取
          </el-button>
          <el-button link type="primary" @click="startEditConfig">重新配置</el-button>
          <el-button link type="danger" @click="handleSignOut">退出登录</el-button>
        </div>

        <el-divider content-position="left">自动同步</el-divider>
        <div style="display: flex; align-items: center; gap: 12px;">
          <el-switch :model-value="syncStore.autoSync" @change="handleAutoSyncToggle" />
          <span style="color: var(--el-text-color-secondary);">
            开启后：本地修改 3 秒内自动上传，他端修改实时拉取（需已执行 SQL 中的 realtime 配置）
          </span>
        </div>
      </div>
    </el-card>

    <el-card class="section-card">
      <template #header>
        <span>备份与恢复</span>
      </template>
      <p style="margin-bottom: 16px; color: var(--el-text-color-secondary);">
        所有数据默认保存在浏览器 localStorage 中。建议定期导出备份以防数据丢失。
      </p>
      <div style="display: flex; gap: 16px; flex-wrap: wrap;">
        <el-button type="primary" @click="handleExport">
          <el-icon><Download /></el-icon>
          导出全部数据
        </el-button>
        <el-upload
          :show-file-list="false"
          :before-upload="handleImport"
          accept=".json"
        >
          <el-button type="warning">
            <el-icon><Upload /></el-icon>
            导入数据
          </el-button>
        </el-upload>
      </div>
    </el-card>

    <el-card class="section-card">
      <template #header>
        <span>数据概览</span>
      </template>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="积分规则数">{{ stats.ruleCount }}</el-descriptions-item>
        <el-descriptions-item label="每日记录数">{{ stats.recordCount }}</el-descriptions-item>
        <el-descriptions-item label="特殊日设置数">{{ stats.specialDayCount }}</el-descriptions-item>
        <el-descriptions-item label="决策场景数">{{ stats.decisionCount }}</el-descriptions-item>
      </el-descriptions>
    </el-card>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePointsStore } from '../stores/points'
import { useDecisionsStore } from '../stores/decisions'
import { useSyncStore } from '../stores/sync'
import { exportToJson, readJsonFile } from '../utils/export'

const pointsStore = usePointsStore()
const decisionsStore = useDecisionsStore()
const syncStore = useSyncStore()

const stats = computed(() => ({
  ruleCount: pointsStore.pointRules.length,
  recordCount: pointsStore.dailyRecords.length,
  specialDayCount: pointsStore.specialDays.length,
  decisionCount: decisionsStore.decisions.length,
}))

// ---- 多端同步 ----
const SETUP_SQL = `create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at bigint not null default 0
);

alter table public.user_data enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;

drop policy if exists "own_data_select" on public.user_data;
create policy "own_data_select" on public.user_data
  for select using (auth.uid() = user_id);

drop policy if exists "own_data_insert" on public.user_data;
create policy "own_data_insert" on public.user_data
  for insert with check (auth.uid() = user_id);

drop policy if exists "own_data_update" on public.user_data;
create policy "own_data_update" on public.user_data
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own_data_delete" on public.user_data;
create policy "own_data_delete" on public.user_data
  for delete using (auth.uid() = user_id);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_data'
  ) then
    alter publication supabase_realtime add table public.user_data;
  end if;
end $$;`

const configForm = reactive({ url: '', anonKey: '' })
const authForm = reactive({ email: '', password: '' })
const editingConfig = ref(false)

const statusText = computed(() => {
  if (syncStore.status === 'syncing') return '同步中…'
  if (syncStore.status === 'error') return '出错'
  return syncStore.lastMessage || '空闲'
})
const statusTagType = computed(() => {
  if (syncStore.status === 'error') return 'danger'
  if (syncStore.status === 'syncing') return 'info'
  return 'success'
})

function copySql() {
  navigator.clipboard.writeText(SETUP_SQL).then(
    () => ElMessage.success('已复制到剪贴板'),
    () => ElMessage.error('复制失败，请手动复制'),
  )
}

function startEditConfig() {
  configForm.url = syncStore.supabaseUrl
  configForm.anonKey = syncStore.supabaseAnonKey
  editingConfig.value = true
}

function cancelEditConfig() {
  editingConfig.value = false
}

async function saveConfig() {
  if (!configForm.url.trim() || !configForm.anonKey.trim()) {
    ElMessage.error('请填写 Project URL 与 anon key')
    return
  }
  syncStore.setConfig(configForm.url, configForm.anonKey)
  editingConfig.value = false
  ElMessage.success('配置已保存')
  await syncStore.restoreSession().catch(() => {})
}

async function handleSignIn() {
  try {
    await syncStore.doSignIn(authForm.email, authForm.password)
    ElMessage.success('登录成功')
    authForm.password = ''
  } catch (e) {
    ElMessage.error(e.message || '登录失败')
  }
}

async function handleSignUp() {
  try {
    const { needConfirm } = await syncStore.doSignUp(authForm.email, authForm.password)
    if (needConfirm) {
      ElMessage.success('注册成功，请前往邮箱确认后再登录')
    } else {
      ElMessage.success('注册成功，已自动登录')
    }
    authForm.password = ''
  } catch (e) {
    ElMessage.error(e.message || '注册失败')
  }
}

async function handleSignOut() {
  await syncStore.doSignOut()
}

async function handleSmartSync() {
  try {
    await syncStore.smartSync()
  } catch (e) {
    ElMessage.error(e.message || '同步失败')
  }
}

async function handleForcePush() {
  try {
    await syncStore.forcePush()
  } catch (e) {
    ElMessage.error(e.message || '推送失败')
  }
}

async function handleForcePull() {
  try {
    await ElMessageBox.confirm(
      '拉取将用云端数据覆盖本地数据，本地未同步的修改会丢失。是否继续？',
      '确认拉取',
      { confirmButtonText: '确认拉取', cancelButtonText: '取消', type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await syncStore.forcePull()
  } catch (e) {
    ElMessage.error(e.message || '拉取失败')
  }
}

function handleAutoSyncToggle(value) {
  syncStore.setAutoSync(value)
}

// ---- 备份与恢复 ----
function handleExport() {
  const data = {
    version: 1,
    exportDate: new Date().toISOString(),
    points: {
      pointRules: pointsStore.pointRules,
      dailyRecords: pointsStore.dailyRecords,
      specialDays: pointsStore.specialDays,
    },
    decisions: decisionsStore.decisions,
  }
  const filename = `toolbox-backup-${new Date().toISOString().slice(0, 10)}.json`
  exportToJson(data, filename)
  ElMessage.success('数据导出成功')
}

const CURRENT_VERSION = 1

async function handleImport(file) {
  try {
    const data = await readJsonFile(file)

    // Version validation
    if (data.version === undefined || data.version === null) {
      ElMessage.error('数据文件缺少版本标识，无法导入')
      return false
    }
    if (typeof data.version !== 'number') {
      ElMessage.error('数据文件版本格式错误')
      return false
    }
    if (data.version > CURRENT_VERSION) {
      ElMessage.error(`数据文件版本 (v${data.version}) 高于当前支持版本 (v${CURRENT_VERSION})，请升级应用后再导入`)
      return false
    }
    // Future: add migration logic here for older versions

    await ElMessageBox.confirm(
      '导入将覆盖当前所有数据，此操作不可撤销。是否继续？',
      '确认导入',
      { confirmButtonText: '确认导入', cancelButtonText: '取消', type: 'warning' }
    )

    if (data.points) {
      pointsStore.pointRules = data.points.pointRules || []
      pointsStore.dailyRecords = data.points.dailyRecords || []
      pointsStore.specialDays = data.points.specialDays || []
    }
    if (data.decisions) {
      decisionsStore.decisions = data.decisions
    }

    ElMessage.success('数据导入成功，页面将刷新')
    setTimeout(() => location.reload(), 1000)
  } catch (e) {
    if (e.message) ElMessage.error(e.message)
  }
  return false
}
</script>

<style scoped>
.guide-list {
  margin: 0 0 8px;
  padding-left: 20px;
  line-height: 1.9;
  color: var(--el-text-color-regular);
}

.sql-block {
  background: var(--el-fill-color-light);
  padding: 12px;
  border-radius: 4px;
  overflow: auto;
  font-size: 12px;
  line-height: 1.6;
  margin: 0;
}
</style>
