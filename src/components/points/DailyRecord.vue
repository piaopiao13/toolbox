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
      <el-button @click="openImport">
        <el-icon><EditPen /></el-icon>手写导入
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

    <!-- Handwrite import dialog -->
    <el-dialog v-model="importVisible" title="手写导入" width="680px">
      <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 12px; flex-wrap: wrap;">
        <span>默认日期：</span>
        <el-date-picker
          v-model="importDate"
          type="date"
          :clearable="false"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          style="width: 160px;"
        />
        <span style="color: var(--el-text-color-secondary); font-size: 12px;">
          文本里可写日期行（如 12月18日）覆盖单条；支持手写别名（在规则管理中配置）
        </span>
      </div>
      <el-input
        v-model="importText"
        type="textarea"
        :rows="6"
        placeholder="粘贴 Notability「转换为文本」后的内容，每行一条：&#10;阅读 3次 三体&#10;跑步 30分钟"
      />
      <div style="margin-top: 12px;">
        <el-button type="primary" @click="handleParse">解析预览</el-button>
      </div>

      <template v-if="parsed">
        <el-alert
          v-if="importUnmatched.length"
          type="warning"
          :closable="false"
          style="margin-top: 12px;"
          :title="`${importUnmatched.length} 行未匹配到规则，已忽略`"
        >
          <div v-for="(u, i) in importUnmatched" :key="i">— {{ u }}</div>
        </el-alert>

        <el-table v-if="importItems.length" :data="importItems" size="small" style="margin-top: 12px;">
          <el-table-column width="44">
            <template #default="{ row }">
              <el-checkbox v-model="row.included" />
            </template>
          </el-table-column>
          <el-table-column label="规则" min-width="150">
            <template #default="{ row }">
              <span>{{ row.rule.name }}</span>
              <el-tag size="small" style="margin-left: 6px;" :type="getTagType(row.rule.category)">
                {{ row.rule.category }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="数量" width="180">
            <template #default="{ row }">
              <template v-if="row.rule.unitType === 'per_task'">
                <el-input-number v-model="row.count" :min="1" :max="999" size="small" style="width: 110px;" />
                <span style="margin-left: 4px;">次</span>
              </template>
              <template v-else>
                <el-input-number v-model="row.durationMinutes" :min="1" :max="1440" :step="5" size="small" style="width: 110px;" />
                <span style="margin-left: 4px;">分钟</span>
                <el-tag v-if="!row.hasAmount" type="warning" size="small" style="margin-left: 4px;">未识别时长</el-tag>
              </template>
            </template>
          </el-table-column>
          <el-table-column label="备注" min-width="140">
            <template #default="{ row }">
              <el-input v-model="row.note" size="small" placeholder="可选" />
            </template>
          </el-table-column>
          <el-table-column label="日期" width="110">
            <template #default="{ row }">{{ row.date }}</template>
          </el-table-column>
        </el-table>
      </template>

      <template #footer>
        <el-button @click="importVisible = false">取消</el-button>
        <el-button type="primary" :disabled="!includedCount" @click="handleImport">
          导入 {{ includedCount }} 条
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed } from 'vue'
import { Delete, EditPen, Plus, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePointsStore } from '../../stores/points'
import { getTagType } from '../../utils/common'
import { parseHandwriteText } from '../../utils/handwrite'

const pointsStore = usePointsStore()

const currentDate = ref(new Date().toISOString().slice(0, 10))
const dialogVisible = ref(false)
const searchKeyword = ref('')

const importVisible = ref(false)
const importText = ref('')
const importDate = ref('')
const importItems = ref([])
const importUnmatched = ref([])
const parsed = ref(false)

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

// ---- 手写导入 ----
const includedCount = computed(() => importItems.value.filter((i) => i.included).length)

function openImport() {
  importVisible.value = true
  importDate.value = currentDate.value
  importText.value = ''
  importItems.value = []
  importUnmatched.value = []
  parsed.value = false
}

function handleParse() {
  if (!importText.value.trim()) {
    ElMessage.warning('请先粘贴手写文本')
    return
  }
  const result = parseHandwriteText(importText.value, pointsStore.pointRules, importDate.value)
  importItems.value = result.items.map((item) => {
    const it = { ...item, included: true }
    // 按时间规则未识别到时长时，给一个可编辑的默认值
    if (it.rule.unitType === 'per_time' && it.durationMinutes == null) {
      it.durationMinutes = it.rule.unitMinutes || 15
    }
    return it
  })
  importUnmatched.value = result.unmatched
  parsed.value = true
  if (result.items.length) ElMessage.success(`解析到 ${result.items.length} 条记录`)
  else ElMessage.warning('没有解析到任何记录，请检查规则名称是否匹配')
}

function handleImport() {
  const toAdd = importItems.value.filter((i) => i.included)
  if (!toAdd.length) {
    ElMessage.warning('请至少勾选一条记录')
    return
  }
  let added = 0
  toAdd.forEach((it) => {
    const duration = it.rule.unitType === 'per_time' ? it.durationMinutes : undefined
    if (it.rule.unitType === 'per_time' && (duration == null || duration < 1)) return
    const record = {
      date: it.date,
      ruleId: it.rule.id,
      count: it.rule.unitType === 'per_task' ? it.count : undefined,
      durationMinutes: duration,
      note: it.note || undefined,
    }
    if (pointsStore.addRecord(record)) added++
  })
  importVisible.value = false
  ElMessage.success(`成功导入 ${added} 条记录`)
}
</script>
