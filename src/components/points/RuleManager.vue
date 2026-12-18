<template>
  <div>
    <div class="flex-between mb-4">
      <div style="display: flex; align-items: center; gap: 12px">
        <span style="font-size: 16px; font-weight: 600">积分规则</span>
        <template v-if="selectedRows.length > 0">
          <el-button size="small" type="success" @click="batchEnable">批量启用</el-button>
          <el-button size="small" type="warning" @click="batchDisable">批量禁用</el-button>
          <el-button size="small" type="danger" @click="batchDelete"
            >批量删除 ({{ selectedRows.length }})</el-button
          >
        </template>
      </div>
      <el-button type="primary" @click="openAdd">
        <el-icon><Plus /></el-icon>添加规则
      </el-button>
    </div>

    <div @dragover.prevent="onRuleDragOver" @drop="onRuleDrop">
      <el-table
        :data="pointsStore.sortedRules"
        stripe
        style="width: 100%"
        @selection-change="onSelectionChange"
      >
        <el-table-column type="selection" width="50" />
        <el-table-column label="规则名称" min-width="160">
          <template #default="{ row }">
            <div>{{ row.name }}</div>
            <div v-if="row.aliases?.length" style="font-size: 12px; color: var(--el-text-color-secondary);">
              别名：{{ row.aliases.join('、') }}
            </div>
          </template>
        </el-table-column>
        <el-table-column label="积分值" width="80">
          <template #default="{ row }">
            <span class="points-positive">{{ row.points }}</span>
          </template>
        </el-table-column>
        <el-table-column label="单位模式" width="160">
          <template #default="{ row }">
            <el-tag v-if="row.unitType === 'per_task'" type="info" size="small">按次</el-tag>
            <el-tag v-else type="success" size="small">按时(每{{ row.unitMinutes }}分钟)</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="category" label="分类" width="100">
          <template #default="{ row }">
            <el-tag :type="getTagType(row.category)" size="small">{{
              row.category || '未分类'
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" size="small" />
          </template>
        </el-table-column>
        <el-table-column width="36" class-name="drag-col">
          <template #default="{ $index }">
            <span
              draggable="true"
              style="
                cursor: grab;
                color: var(--el-text-color-placeholder);
                font-size: 16px;
                user-select: none;
              "
              title="拖拽排序"
              @dragstart="onRuleDragStart($event, $index)"
              @dragend="onRuleDragEnd"
              >⠿</span
            >
          </template>
        </el-table-column>
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button size="small" @click="openEdit(row)">编辑</el-button>
            <el-button size="small" type="danger" @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑规则' : '添加规则'" width="500px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="规则名称" required>
          <el-input v-model="form.name" placeholder="如：整理房间" />
        </el-form-item>
        <el-form-item label="手写别名">
          <el-input v-model="form.aliases" placeholder="手写时可能的其它叫法，用、或逗号分隔，如：洗碗、洗洗" />
        </el-form-item>
        <el-form-item label="积分值" required>
          <el-input-number v-model="form.points" :min="0.1" :step="0.5" :precision="1" />
        </el-form-item>
        <el-form-item label="单位模式" required>
          <el-radio-group v-model="form.unitType">
            <el-radio value="per_task">按次</el-radio>
            <el-radio value="per_time">按时</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.unitType === 'per_time'" label="每(分钟)" required>
          <el-input-number v-model="form.unitMinutes" :min="1" :max="120" :step="5" />
        </el-form-item>
        <el-form-item label="分类">
          <el-input v-model="form.category" placeholder="如：家务、学习、运动" />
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
import { ref, reactive } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePointsStore } from '../../stores/points'
import { getTagType } from '../../utils/common'

const pointsStore = usePointsStore()

const dialogVisible = ref(false)
const isEdit = ref(false)
const editId = ref(null)
const selectedRows = ref([])

function onSelectionChange(rows) {
  selectedRows.value = rows
}

function batchEnable() {
  selectedRows.value.forEach((r) => pointsStore.updateRule(r.id, { enabled: true }))
  ElMessage.success(`已启用 ${selectedRows.value.length} 条规则`)
}

function batchDisable() {
  selectedRows.value.forEach((r) => pointsStore.updateRule(r.id, { enabled: false }))
  ElMessage.success(`已禁用 ${selectedRows.value.length} 条规则`)
}

function batchDelete() {
  ElMessageBox.confirm(
    `确定删除选中的 ${selectedRows.value.length} 条规则吗？此操作不可撤销。`,
    '批量删除',
    { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' },
  )
    .then(() => {
      selectedRows.value.forEach((r) => pointsStore.deleteRule(r.id))
      ElMessage.success(`已删除 ${selectedRows.value.length} 条规则`)
    })
    .catch(() => {})
}

// ---- Rule drag reorder ----
const dragFromRuleIndex = ref(-1)
const dragOverRuleRow = ref(null)

function onRuleDragStart(e, index) {
  dragFromRuleIndex.value = index
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', index)
}

function onRuleDragOver(e) {
  const tr = e.target.closest('tr')
  if (!tr || tr.parentElement.tagName !== 'TBODY') return
  if (dragOverRuleRow.value && dragOverRuleRow.value !== tr) {
    dragOverRuleRow.value.style.borderTop = ''
  }
  dragOverRuleRow.value = tr
  tr.style.borderTop = '2px solid var(--el-color-primary)'
}

function onRuleDrop(e) {
  if (dragOverRuleRow.value) {
    dragOverRuleRow.value.style.borderTop = ''
  }
  const tr = e.target.closest('tr')
  if (!tr) return
  const rows = Array.from(tr.parentElement.querySelectorAll('tr'))
  const toIndex = rows.indexOf(tr)
  const from = dragFromRuleIndex.value
  if (from < 0 || from === toIndex) return
  pointsStore.reorderRules(from, toIndex)
  dragFromRuleIndex.value = -1
  dragOverRuleRow.value = null
}

function onRuleDragEnd() {
  if (dragOverRuleRow.value) {
    dragOverRuleRow.value.style.borderTop = ''
  }
  dragFromRuleIndex.value = -1
  dragOverRuleRow.value = null
}

const defaultForm = () => ({
  name: '',
  points: 1,
  unitType: 'per_task',
  unitMinutes: 15,
  category: '',
  aliases: '',
})

const form = reactive(defaultForm())

function openAdd() {
  isEdit.value = false
  editId.value = null
  Object.assign(form, defaultForm())
  dialogVisible.value = true
}

function openEdit(rule) {
  isEdit.value = true
  editId.value = rule.id
  Object.assign(form, {
    name: rule.name,
    points: rule.points,
    unitType: rule.unitType,
    unitMinutes: rule.unitMinutes || 15,
    category: rule.category || '',
    aliases: (rule.aliases || []).join('、'),
  })
  dialogVisible.value = true
}

function handleSave() {
  if (!form.name.trim()) {
    ElMessage.warning('请输入规则名称')
    return
  }
  const payload = { ...form, aliases: form.aliases.split(/[,，、\s]+/).filter(Boolean) }
  if (isEdit.value) {
    pointsStore.updateRule(editId.value, payload)
    ElMessage.success('规则已更新')
  } else {
    pointsStore.addRule(payload)
    ElMessage.success('规则已添加')
  }
  dialogVisible.value = false
}

function handleDelete(rule) {
  ElMessageBox.confirm(`确定删除规则"${rule.name}"吗？`, '确认删除', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
  })
    .then(() => {
      pointsStore.deleteRule(rule.id)
      ElMessage.success('规则已删除')
    })
    .catch(() => {})
}
</script>

<style scoped>
:deep(.drag-col .cell) {
  text-overflow: initial;
}
</style>
