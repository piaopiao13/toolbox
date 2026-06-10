<template>
  <div class="page-container">
    <h2 style="margin-bottom: 24px;">数据管理</h2>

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
import { computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePointsStore } from '../stores/points'
import { useDecisionsStore } from '../stores/decisions'
import { exportToJson, readJsonFile } from '../utils/export'

const pointsStore = usePointsStore()
const decisionsStore = useDecisionsStore()

const stats = computed(() => ({
  ruleCount: pointsStore.pointRules.length,
  recordCount: pointsStore.dailyRecords.length,
  specialDayCount: pointsStore.specialDays.length,
  decisionCount: decisionsStore.decisions.length,
}))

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
