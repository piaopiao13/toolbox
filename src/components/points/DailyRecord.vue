<template>
  <div>
    <!-- Date picker + summary -->
    <div class="flex-between mb-4">
      <el-date-picker v-model="currentDate" type="date" :clearable="false" format="YYYY-MM-DD" value-format="YYYY-MM-DD" />
      <div style="display: flex; gap: 24px;">
        <div class="text-center">
          <div class="stat-value points-positive">{{ dailyTotal }}</div>
          <div class="stat-label">今日积分</div>
        </div>
        <div class="text-center">
          <div class="stat-value" style="color: var(--el-color-primary);">{{ records.length }}</div>
          <div class="stat-label">完成事项</div>
        </div>
      </div>
    </div>

    <!-- Multiplier badge -->
    <el-alert
      v-if="dayMultiplier !== 1"
      :title="`今日倍率：${dayMultiplier}x`"
      :type="dayMultiplier > 1 ? 'success' : 'warning'"
      :closable="false"
      show-icon
      style="margin-bottom: 16px;"
    />

    <!-- Add + Search -->
    <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 16px;">
      <el-button type="primary" @click="openAdd">
        <el-icon><Plus /></el-icon>添加记录
      </el-button>
      <el-input
        v-model="searchKeyword"
        placeholder="搜索规则名称、分类、备注..."
        clearable
        :prefix-icon="Search"
        style="width: 280px;"
      />
    </div>

    <!-- Records list -->
    <el-timeline v-if="filteredRecords.length > 0">
      <el-timeline-item
        v-for="r in filteredRecords"
        :key="r.id"
        :timestamp="r.createdAt ? new Date(r.createdAt).toLocaleTimeString() : ''"
        placement="top"
      >
        <el-card shadow="hover" style="position: relative;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div>
              <strong>{{ r.rule?.name }}</strong>
              <el-tag size="small" style="margin-left: 8px;" :type="getTagType(r.rule?.category)">
                {{ r.rule?.category }}
              </el-tag>
              <span style="margin-left: 12px; color: var(--el-text-color-secondary); font-size: 13px;">
                <template v-if="r.rule?.unitType === 'per_task'">× {{ r.count }} 次</template>
                <template v-else>{{ r.durationMinutes }} 分钟</template>
              </span>
              <span v-if="r.note" style="margin-left: 8px; font-size: 13px; color: var(--el-text-color-secondary);">
                — {{ r.note }}
              </span>
            </div>
            <div style="display: flex; align-items: center; gap: 12px;">
              <span class="points-positive" style="font-size: 18px; font-weight: 700;">+{{ r.earnedPoints }}</span>
              <el-button size="small" :icon="Delete" circle @click="handleDelete(r)" />
            </div>
          </div>
        </el-card>
      </el-timeline-item>
    </el-timeline>

    <el-empty v-else-if="records.length === 0" description="今天还没有记录，开始添加吧！" />
    <el-empty v-else description="没有匹配的记录" :image-size="60" />

    <!-- Add dialog -->
    <el-dialog v-model="dialogVisible" title="添加记录" width="450px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="规则" required>
          <el-select v-model="form.ruleId" placeholder="选择规则" filterable style="width: 100%;" @change="onRuleChange">
            <el-option
              v-for="r in enabledRules"
              :key="r.id"
              :label="`${r.name} (${r.unitType === 'per_task' ? '按次' : r.unitMinutes + '分钟/' + r.points + '分'})`"
              :value="r.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="selectedRule?.unitType === 'per_task'" label="次数" required>
          <el-input-number v-model="form.count" :min="1" :max="999" />
        </el-form-item>
        <el-form-item v-if="selectedRule?.unitType === 'per_time'" label="分钟数" required>
          <el-input-number v-model="form.durationMinutes" :min="1" :max="1440" :step="5" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.note" placeholder="可选备注" maxlength="50" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { Delete, Plus, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePointsStore } from '../../stores/points'
import { getTagType } from '../../utils/common'

const pointsStore = usePointsStore()

const currentDate = ref(new Date().toISOString().slice(0, 10))
const dialogVisible = ref(false)
const searchKeyword = ref('')

const defaultForm = () => ({
  ruleId: null,
  count: 1,
  durationMinutes: 30,
  note: '',
})

const form = reactive(defaultForm())

const records = computed(() => pointsStore.getRecordsByDate(currentDate.value))

const filteredRecords = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase()
  if (!kw) return records.value
  return records.value.filter((r) => {
    return (
      r.rule?.name?.toLowerCase().includes(kw) ||
      r.rule?.category?.toLowerCase().includes(kw) ||
      r.note?.toLowerCase().includes(kw)
    )
  })
})
const dailyTotal = computed(() => Number(records.value.reduce((s, r) => s + r.earnedPoints, 0).toFixed(1)))
const dayMultiplier = computed(() => pointsStore.getDayMultiplier(currentDate.value))

const enabledRules = computed(() =>
  pointsStore.pointRules
    .filter((r) => r.enabled)
    .sort((a, b) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity))
)
const selectedRule = computed(() => {
  if (!form.ruleId) return null
  return pointsStore.getRuleById(form.ruleId)
})

function onRuleChange() {
  // reset fields when rule changes
}

function openAdd() {
  Object.assign(form, defaultForm())
  dialogVisible.value = true
}

function handleSave() {
  if (!form.ruleId) {
    ElMessage.warning('请选择规则')
    return
  }
  const record = {
    date: currentDate.value,
    ruleId: form.ruleId,
    count: selectedRule.value?.unitType === 'per_task' ? form.count : undefined,
    durationMinutes: selectedRule.value?.unitType === 'per_time' ? form.durationMinutes : undefined,
    note: form.note || undefined,
  }
  pointsStore.addRecord(record)
  dialogVisible.value = false
  ElMessage.success('记录已添加')
}

function handleDelete(record) {
  ElMessageBox.confirm(
    `确定删除"${record.rule?.name || '未知'}"的记录吗？`,
    '确认删除',
    { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
  ).then(() => {
    pointsStore.deleteRecord(record.id)
    ElMessage.success('记录已删除')
  }).catch(() => {})
}
</script>
