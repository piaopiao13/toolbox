<template>
  <div>
    <div class="flex-between mb-4">
      <span style="font-size: 16px; font-weight: 600;">决策场景</span>
      <el-button type="primary" size="small" @click="openAdd">
        <el-icon><Plus /></el-icon>新建
      </el-button>
    </div>

    <div v-if="store.decisions.length === 0">
      <el-empty description="暂无决策" :image-size="80" />
    </div>

    <div v-for="d in store.decisions" :key="d.id" style="margin-bottom: 8px;">
      <el-card
        :class="['decision-card', { 'is-active': d.id === activeId }]"
        shadow="hover"
        @click="emit('select', d.id); activeId = d.id"
      >
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <div style="font-weight: 600;">{{ d.name }}</div>
            <div v-if="d.note" style="font-size: 12px; color: var(--el-text-color-secondary); margin-top: 4px;">
              {{ d.note }}
            </div>
            <div style="font-size: 12px; color: var(--el-text-color-secondary); margin-top: 4px;">
              {{ d.options?.length || 0 }} 选项 · {{ d.dimensions?.length || 0 }} 维度
            </div>
          </div>
          <el-button
            size="small"
            type="danger"
            :icon="Delete"
            circle
            @click.stop="handleDelete(d)"
          />
        </div>
      </el-card>
    </div>

    <el-dialog v-model="dialogVisible" title="新建决策场景" width="400px">
      <el-form :model="form" label-width="80px">
        <el-form-item label="名称" required>
          <el-input v-model="form.name" placeholder="如：买哪台笔记本电脑" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.note" placeholder="可选备注" type="textarea" :rows="2" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSave">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { Plus, Delete } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useDecisionsStore } from '../../stores/decisions'

const emit = defineEmits(['select', 'refresh'])
const store = useDecisionsStore()

const activeId = ref(null)
const dialogVisible = ref(false)
const form = reactive({ name: '', note: '' })

function openAdd() {
  form.name = ''
  form.note = ''
  dialogVisible.value = true
}

function handleSave() {
  if (!form.name.trim()) {
    ElMessage.warning('请输入决策名称')
    return
  }
  const d = store.addDecision(form.name.trim(), form.note.trim())
  dialogVisible.value = false
  ElMessage.success('决策场景已创建')
  activeId.value = d.id
  emit('select', d.id)
}

function handleDelete(d) {
  ElMessageBox.confirm(`确定删除"${d.name}"吗？此操作不可撤销。`, '确认删除', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
  }).then(() => {
    store.deleteDecision(d.id)
    if (activeId.value === d.id) {
      activeId.value = null
      emit('refresh')
    }
    ElMessage.success('已删除')
  }).catch(() => {})
}
</script>

<style scoped>
.decision-card {
  cursor: pointer;
  transition: border-color 0.2s;
}
.decision-card:hover {
  border-color: var(--el-color-primary-light-3);
}
.decision-card.is-active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
</style>
