<template>
  <div>
    <el-card class="section-card">
      <template #header>
        <div class="flex-between">
          <span style="font-weight: 600;">
            {{ decision?.name || '决策矩阵' }}
            <el-tag v-if="decision" size="small" style="margin-left: 8px;">
              {{ decision.options.length }} 选项 · {{ decision.dimensions.length }} 维度
            </el-tag>
          </span>
          <el-button
            v-if="decision?.options.length && decision?.dimensions.length"
            size="small"
            type="success"
            @click="handleExportCSV"
          >
            <el-icon><Download /></el-icon>导出 CSV
          </el-button>
        </div>
      </template>

      <!-- Dimension management -->
      <div class="flex-between mb-4">
        <span style="font-weight: 500;">评估维度</span>
        <el-button size="small" type="primary" @click="showAddDimension = true">
          <el-icon><Plus /></el-icon>添加维度
        </el-button>
      </div>

      <div v-if="decision?.dimensions.length" style="display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px;">
        <el-card
          v-for="(dim, dimIndex) in decision.dimensions"
          :key="dim.id"
          shadow="never"
          size="small"
          draggable="true"
          :class="['dim-card', { 'drag-over': dragOverDimIndex === dimIndex }]"
          style="padding: 4px 8px; background: var(--el-color-primary-light-9); cursor: grab;"
          @dragstart="onDimDragStart($event, dimIndex)"
          @dragover.prevent="onDimDragOver($event, dimIndex)"
          @dragleave="onDimDragLeave"
          @drop="onDimDrop($event, dimIndex)"
          @dragend="onDimDragEnd"
        >
          <div style="display: flex; align-items: center; gap: 4px; font-size: 13px;">
            <span style="cursor: grab; color: var(--el-text-color-placeholder);" title="拖拽排序">⠿</span>
            <el-input
              v-model="dim.name"
              size="small"
              placeholder="维度名"
              style="width: 80px;"
              @input="store.updateDimension(decisionId, dim.id, { name: dim.name })"
            />
            <span style="color: var(--el-text-color-secondary);">w=</span>
            <el-input-number
              v-model="dim.weight"
              size="small"
              :min="1"
              :max="10"
              style="width: 80px;"
              @change="store.updateDimension(decisionId, dim.id, { weight: dim.weight })"
            />
            <el-button
              size="small"
              :icon="Delete"
              circle
              type="danger"
              @click="store.removeDimension(decisionId, dim.id)"
            />
          </div>
        </el-card>
      </div>

      <!-- Options management -->
      <div class="flex-between mb-4" style="margin-top: 16px;">
        <span style="font-weight: 500;">选项 / 候选</span>
        <div style="display: flex; gap: 8px;">
          <el-input
            v-model="newOptionName"
            placeholder="选项名称"
            size="small"
            style="width: 150px;"
            @keyup.enter="addOption"
          />
          <el-button size="small" type="primary" @click="addOption">
            <el-icon><Plus /></el-icon>添加
          </el-button>
        </div>
      </div>

      <!-- Matrix table -->
      <div v-if="decision?.options.length && decision?.dimensions.length">
        <div
          @dragover.prevent="onOptDragOver"
          @drop="onOptDrop"
        >
        <el-table
          ref="tableRef"
          :data="tableData"
          border stripe size="small" max-height="500"
          row-key="optionId"
        >
          <el-table-column label="选项" width="140" fixed>
            <template #header>
              <span style="font-weight: 600;">选项 / 维度</span>
            </template>
            <template #default="{ row }">
              <div style="display: flex; align-items: center; gap: 4px;">
                <el-input
                  v-model="row.optionName"
                  size="small"
                  placeholder="选项名"
                  style="width: 80px;"
                  @input="store.updateOptionName(decisionId, row.optionId, row.optionName)"
                />
                <el-button
                  size="small"
                  :icon="Delete"
                  circle
                  type="danger"
                  @click="store.removeOption(decisionId, row.optionId)"
                />
              </div>
            </template>
          </el-table-column>
          <el-table-column
            v-for="dim in decision.dimensions"
            :key="dim.id"
            :label="dim.name || '未命名'"
            :width="140"
          >
            <template #header>
              <div style="text-align: center;">
                <div>{{ dim.name || '未命名' }}</div>
                <div style="font-size: 11px; color: var(--el-text-color-secondary);">w={{ dim.weight }}</div>
              </div>
            </template>
            <template #default="{ row }">
              <div style="display: flex; flex-direction: column; align-items: center; gap: 4px;">
                <el-input-number
                  v-model="row.scores[dim.id]"
                  size="small"
                  :min="0"
                  :max="dim.maxScore"
                  :step="0.5"
                  controls-position="right"
                  style="width: 80px;"
                  @change="store.setScore(decisionId, row.optionId, dim.id, row.scores[dim.id])"
                />
                <el-input
                  :model-value="row.details?.[dim.id] ?? ''"
                  size="small"
                  placeholder="备注"
                  style="width: 110px;"
                  @input="(val) => store.setDetail(decisionId, row.optionId, dim.id, val)"
                />
              </div>
            </template>
          </el-table-column>
          <el-table-column width="36">
            <template #default="{ $index }">
              <span
                draggable="true"
                style="cursor: grab; color: var(--el-text-color-placeholder); font-size: 16px; user-select: none;"
                title="拖拽排序"
                @dragstart="onOptDragStart($event, $index)"
                @dragend="onOptDragEnd"
              >⠿</span>
            </template>
          </el-table-column>
          <el-table-column label="加权总分" width="120" fixed="right">
            <template #header>
              <div style="text-align: center; color: var(--el-color-danger); font-weight: 700;">加权总分</div>
            </template>
            <template #default="{ row }">
              <div
                :class="['score-cell', { 'is-highest': row.isHighest }]"
              >
                {{ row.weightedScore }}
                <el-tag v-if="row.isHighest" size="small" type="success" style="margin-left: 4px;">最佳</el-tag>
              </div>
            </template>
          </el-table-column>
        </el-table>
        </div>

        <!-- Chart -->
        <div class="chart-container" style="margin-top: 24px;">
          <h4 style="text-align: center; margin-bottom: 12px;">得分对比</h4>
          <Bar v-if="chartData" :data="chartData" :options="chartOptions" />
        </div>
      </div>

      <el-empty
        v-else-if="decision && !decision.dimensions.length"
        description="请先添加评估维度"
        :image-size="80"
      />
      <el-empty
        v-else-if="decision && !decision.options.length"
        description="请先添加待评估的选项"
        :image-size="80"
      />
    </el-card>

    <!-- Add dimension dialog -->
    <el-dialog v-model="showAddDimension" title="添加评估维度" width="400px">
      <el-form :model="dimForm" label-width="100px">
        <el-form-item label="维度名称" required>
          <el-input v-model="dimForm.name" placeholder="如：价格、性能、外观" />
        </el-form-item>
        <el-form-item label="权重 (1-10)" required>
          <el-input-number v-model="dimForm.weight" :min="1" :max="10" />
        </el-form-item>
        <el-form-item label="评分上限">
          <el-input-number v-model="dimForm.maxScore" :min="1" :max="10" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddDimension = false">取消</el-button>
        <el-button type="primary" @click="handleAddDimension">添加</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, ref, reactive } from 'vue'
import { Plus, Delete, Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { Bar } from 'vue-chartjs'
import { useDecisionsStore } from '../../stores/decisions'
import { exportDecisionToCSV } from '../../utils/export'
import '../../utils/chart'

const props = defineProps({
  decisionId: { type: String, required: true },
})

const store = useDecisionsStore()

const showAddDimension = ref(false)
const dimForm = reactive({ name: '', weight: 5, maxScore: 5 })
const newOptionName = ref('')
const tableRef = ref(null)

// ---- Dimension drag state ----
const dragFromDimIndex = ref(-1)
const dragOverDimIndex = ref(-1)

function onDimDragStart(e, index) {
  dragFromDimIndex.value = index
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', index)
}

function onDimDragOver(e, index) {
  dragOverDimIndex.value = index
}

function onDimDragLeave() {
  dragOverDimIndex.value = -1
}

function onDimDrop(e, index) {
  const from = dragFromDimIndex.value
  dragOverDimIndex.value = -1
  if (from < 0 || from === index) return
  store.reorderDimensions(props.decisionId, from, index)
  dragFromDimIndex.value = -1
}

function onDimDragEnd() {
  dragFromDimIndex.value = -1
  dragOverDimIndex.value = -1
}

// ---- Option drag state ----
const dragFromOptIndex = ref(-1)
const dragOverOptRow = ref(null)

function onOptDragStart(e, index) {
  dragFromOptIndex.value = index
  e.dataTransfer.effectAllowed = 'move'
  e.dataTransfer.setData('text/plain', index)
}

function onOptDragOver(e) {
  const tr = e.target.closest('tr')
  if (tr) {
    // Remove highlight from previous row
    if (dragOverOptRow.value && dragOverOptRow.value !== tr) {
      dragOverOptRow.value.style.borderTop = ''
    }
    dragOverOptRow.value = tr
    tr.style.borderTop = '2px solid var(--el-color-primary)'
  }
}

function onOptDrop(e) {
  if (dragOverOptRow.value) {
    dragOverOptRow.value.style.borderTop = ''
  }
  const tr = e.target.closest('tr')
  if (!tr) return
  const rows = Array.from(tr.parentElement.querySelectorAll('tr'))
  const toIndex = rows.indexOf(tr)
  const from = dragFromOptIndex.value
  if (from < 0 || from === toIndex) return
  store.reorderOptions(props.decisionId, from, toIndex)
  dragFromOptIndex.value = -1
  dragOverOptRow.value = null
}

function onOptDragEnd() {
  if (dragOverOptRow.value) {
    dragOverOptRow.value.style.borderTop = ''
  }
  dragFromOptIndex.value = -1
  dragOverOptRow.value = null
}

const decision = computed(() => store.getDecisionById(props.decisionId))

const tableData = computed(() => {
  const d = decision.value
  if (!d) return []

  const scores = store.getWeightedScores(props.decisionId)
  const maxScore = scores.length ? Math.max(...scores.map((s) => s.score)) : 0

  return d.options.map((opt) => {
    const s = scores.find((s) => s.optionId === opt.id)
    return {
      optionId: opt.id,
      optionName: opt.name,
      scores: { ...opt.scores },
      details: opt.details || {},
      weightedScore: s ? s.score : 0,
      isHighest: s ? s.score === maxScore && maxScore > 0 : false,
    }
  })
})

const chartData = computed(() => {
  const data = tableData.value
  if (!data.length) return null
  return {
    labels: data.map((d) => d.optionName || '未命名'),
    datasets: [
      {
        label: '加权总分',
        data: data.map((d) => d.weightedScore),
        backgroundColor: data.map((d) =>
          d.isHighest ? 'rgba(103, 194, 58, 0.8)' : 'rgba(64, 158, 255, 0.6)'
        ),
        borderRadius: 4,
      },
    ],
  }
})

const chartOptions = {
  responsive: true,
  scales: {
    y: { beginAtZero: true },
  },
  plugins: {
    legend: { display: false },
  },
}

function addOption() {
  if (!newOptionName.value.trim()) {
    ElMessage.warning('请输入选项名称')
    return
  }
  store.addOption(props.decisionId, newOptionName.value.trim())
  newOptionName.value = ''
}

function handleExportCSV() {
  const d = decision.value
  if (!d) return
  const scores = store.getWeightedScores(props.decisionId)
  exportDecisionToCSV(d, scores)
  ElMessage.success('CSV 导出成功')
}

function handleAddDimension() {
  if (!dimForm.name.trim()) {
    ElMessage.warning('请输入维度名称')
    return
  }
  store.addDimension(props.decisionId, { ...dimForm })
  showAddDimension.value = false
  dimForm.name = ''
  dimForm.weight = 5
  dimForm.maxScore = 5
}
</script>

<style scoped>
.score-cell {
  text-align: center;
  font-size: 18px;
  font-weight: 700;
  color: var(--el-color-primary);
}
.score-cell.is-highest {
  color: var(--el-color-success);
}

.dim-card {
  transition: transform 0.15s, box-shadow 0.15s;
}
.dim-card.drag-over {
  transform: translateX(4px);
  box-shadow: 0 0 0 2px var(--el-color-primary);
}
</style>
