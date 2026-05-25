<template>
  <div>
    <el-alert
      title="系统自动识别周末 (周六、周日) 并应用 1.5x 倍率。手动添加的特殊日倍率会覆盖当天自动倍率。"
      type="info"
      :closable="false"
      show-icon
      style="margin-bottom: 16px;"
    />

    <div class="flex-between mb-4">
      <span style="font-size: 16px; font-weight: 600;">特殊日列表</span>
      <el-button type="primary" @click="openAdd">
        <el-icon><Plus /></el-icon>添加特殊日
      </el-button>
    </div>

    <el-table :data="pointsStore.specialDays" stripe style="width: 100%">
      <el-table-column prop="date" label="日期" width="160" />
      <el-table-column prop="label" label="说明" min-width="160" />
      <el-table-column label="倍率" width="120">
        <template #default="{ row }">
          <el-tag type="success">{{ row.multiplier }}x</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80">
        <template #default="{ row }">
          <el-button size="small" type="danger" :icon="Delete" circle @click="handleDelete(row)" />
        </template>
      </el-table-column>
    </el-table>

    <el-empty v-if="pointsStore.specialDays.length === 0" description="暂无特殊日设置" />

    <el-dialog v-model="dialogVisible" title="添加特殊日" width="450px">
      <el-form :model="form" label-width="100px">
        <el-form-item label="日期" required>
          <el-date-picker v-model="form.date" type="date" format="YYYY-MM-DD" value-format="YYYY-MM-DD" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="倍率" required>
          <el-input-number v-model="form.multiplier" :min="0.5" :max="5" :step="0.5" :precision="1" />
        </el-form-item>
        <el-form-item label="说明">
          <el-input v-model="form.label" placeholder="如：国庆节" />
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
import { Plus, Delete } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { usePointsStore } from '../../stores/points'

const pointsStore = usePointsStore()

const dialogVisible = ref(false)
const form = reactive({
  date: '',
  multiplier: 1.5,
  label: '',
})

function openAdd() {
  form.date = ''
  form.multiplier = 1.5
  form.label = ''
  dialogVisible.value = true
}

function handleSave() {
  if (!form.date) {
    ElMessage.warning('请选择日期')
    return
  }
  pointsStore.addSpecialDay({ ...form })
  dialogVisible.value = false
  ElMessage.success('特殊日已添加')
}

function handleDelete(row) {
  ElMessageBox.confirm(`确定移除 ${row.date} (${row.label || '未标注'}) 的特殊日设置吗？`, '确认删除', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
  }).then(() => {
    pointsStore.deleteSpecialDay(row.date)
    ElMessage.success('已删除')
  }).catch(() => {})
}
</script>
