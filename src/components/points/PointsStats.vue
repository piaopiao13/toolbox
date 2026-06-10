<template>
  <div>
    <!-- Date range picker -->
    <el-card class="section-card">
      <div class="flex-between">
        <span style="font-weight: 600;">统计范围</span>
        <div style="width: 320px;">
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            :clearable="false"
            style="width: 100%;"
          />
        </div>
      </div>
    </el-card>

    <el-alert
      v-if="!isRangeValid"
      title="日期范围无效：开始日期不能晚于结束日期，请重新选择"
      type="error"
      :closable="false"
      show-icon
      style="margin-bottom: 16px;"
    />

    <!-- Summary cards -->
    <el-row :gutter="16" style="margin-bottom: 20px;">
      <el-col :xs="12" :sm="6">
        <el-card shadow="hover">
          <div class="text-center">
            <div class="stat-value points-positive">{{ summary.totalPoints }}</div>
            <div class="stat-label">总积分</div>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card shadow="hover">
          <div class="text-center">
            <div class="stat-value" style="color: var(--el-color-primary);">{{ summary.dailyAvg }}</div>
            <div class="stat-label">日均积分</div>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card shadow="hover">
          <div class="text-center">
            <div class="stat-value" style="color: var(--el-color-danger);">{{ summary.maxDay }}</div>
            <div class="stat-label">单日最高</div>
          </div>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="6">
        <el-card shadow="hover">
          <div class="text-center">
            <div class="stat-value" style="color: var(--el-color-purple);">{{ summary.totalRecords }}</div>
            <div class="stat-label">总记录数</div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- Daily points heatmap-style row -->
    <el-card class="section-card">
      <template #header>
        <div class="flex-between">
          <span>每日积分趋势 ({{ dateRange[0] }} ~ {{ dateRange[1] }})</span>
          <el-radio-group v-model="trendType" size="small">
            <el-radio-button value="bar">柱状图</el-radio-button>
            <el-radio-button value="line">折线图</el-radio-button>
          </el-radio-group>
        </div>
      </template>
      <div class="chart-container">
        <Bar v-show="trendType === 'bar'" v-if="trendChartData" :data="trendChartData" :options="trendOptions" />
        <Line v-show="trendType === 'line'" v-if="trendChartData" :data="trendChartData" :options="trendOptions" />
        <el-empty v-else description="该时间段暂无数据" :image-size="60" />
      </div>
    </el-card>

    <!-- Category distribution + rules breakdown -->
    <el-row :gutter="16">
      <el-col :xs="24" :sm="12">
        <el-card class="section-card">
          <template #header><span>分类分布</span></template>
          <div class="chart-container">
            <Pie v-if="pieData" :data="pieData" :options="pieOptions" />
            <el-empty v-else description="暂无数据" :image-size="60" />
          </div>
        </el-card>
      </el-col>
      <el-col :xs="24" :sm="12">
        <el-card class="section-card">
          <template #header><span>分类详情</span></template>
          <el-table :data="categoryList" stripe size="small" max-height="300">
            <el-table-column prop="name" label="分类" />
            <el-table-column prop="points" label="积分" width="80">
              <template #default="{ row }">
                <span class="points-positive">{{ row.points }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="count" label="次数" width="60" />
            <el-table-column prop="percent" label="占比" width="80">
              <template #default="{ row }">
                {{ row.percent }}%
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <!-- Top rules -->
    <el-card class="section-card">
      <template #header><span>规则排行（按总积分）</span></template>
      <el-table :data="ruleRanking" stripe size="small" max-height="300">
        <el-table-column type="index" label="#" width="50" />
        <el-table-column prop="name" label="规则" />
        <el-table-column prop="category" label="分类" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="getTagType(row.category)">{{ row.category || '未分类' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="points" label="总积分" width="80">
          <template #default="{ row }">
            <span class="points-positive">{{ row.points }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="count" label="次数" width="60" />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { Bar, Line, Pie } from 'vue-chartjs'
import {
  Chart as ChartJS,
  Title, Tooltip, Legend,
  BarElement, CategoryScale, LinearScale, PointElement, LineElement,
  ArcElement, Filler,
} from 'chart.js'
import { usePointsStore } from '../../stores/points'
import { getTagType } from '../../utils/common'

ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Filler)

const pointsStore = usePointsStore()

// ---- Date range: default to this month ----
const now = new Date()
const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
// last day of month
const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
const monthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

const dateRange = ref([monthStart, monthEnd])
const trendType = ref('bar')

const isRangeValid = computed(() => {
  const [s, e] = dateRange.value
  if (!s || !e) return true
  return s <= e
})

// ---- Generate all dates in range ----
function getDatesInRange(start, end) {
  const dates = []
  const cur = new Date(start)
  const endD = new Date(end)
  while (cur <= endD) {
    dates.push(cur.toISOString().slice(0, 10))
    cur.setDate(cur.getDate() + 1)
  }
  return dates
}

// ---- Records in range ----
const rangeRecords = computed(() => {
  const [s, e] = dateRange.value
  if (!s || !e) return []
  return pointsStore.getRecordsByDateRange(s, e)
})

// ---- Daily points for trend chart ----
const dailyPoints = computed(() => {
  const [s, e] = dateRange.value
  if (!s || !e) return []
  const dates = getDatesInRange(s, e)
  return dates.map((d) => ({
    date: d,
    points: pointsStore.getDatePoints(d),
  }))
})

// ---- Summary ----
const summary = computed(() => {
  const records = rangeRecords.value
  const days = dailyPoints.value.length || 1
  const total = Number(records.reduce((s, r) => s + r.earnedPoints, 0).toFixed(1))
  const maxDay = Math.max(...dailyPoints.value.map((d) => d.points), 0)
  return {
    totalPoints: total,
    dailyAvg: days > 0 ? Number((total / days).toFixed(1)) : 0,
    maxDay,
    totalRecords: records.length,
  }
})

// ---- Trend chart data ----
const trendChartData = computed(() => {
  const data = dailyPoints.value
  if (!data.length) return null
  // Shorten labels if too many days
  const step = data.length > 31 ? Math.ceil(data.length / 31) : 1
  return {
    labels: data.map((d, i) => i % step === 0 ? d.date.slice(5) : ''),
    datasets: [
      {
        label: '积分',
        data: data.map((d) => d.points),
        backgroundColor: 'rgba(64, 158, 255, 0.6)',
        borderColor: '#409EFF',
        borderWidth: 2,
        pointRadius: data.length > 31 ? 0 : 3,
        pointBackgroundColor: '#409EFF',
        fill: trendType.value === 'line',
        tension: 0.3,
        borderRadius: 4,
      },
    ],
  }
})

const trendOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: true,
  scales: {
    y: { beginAtZero: true, ticks: { stepSize: 1 } },
    x: {
      ticks: { maxRotation: 45, font: { size: 11 } },
    },
  },
  plugins: { legend: { display: false } },
}))

// ---- Category breakdown ----
const categoryMap = computed(() => {
  const map = {}
  rangeRecords.value.forEach((r) => {
    const cat = r.rule?.category || '未分类'
    if (!map[cat]) map[cat] = { points: 0, count: 0 }
    map[cat].points = Number((map[cat].points + r.earnedPoints).toFixed(1))
    map[cat].count++
  })
  return map
})

const categoryList = computed(() => {
  const total = summary.value.totalPoints
  return Object.entries(categoryMap.value)
    .map(([name, data]) => ({
      name,
      points: Number(data.points.toFixed(1)),
      count: data.count,
      percent: total > 0 ? ((data.points / total) * 100).toFixed(1) : 0,
    }))
    .sort((a, b) => b.points - a.points)
})

const pieData = computed(() => {
  const entries = Object.entries(categoryMap.value)
  if (!entries.length) return null
  return {
    labels: entries.map(([k]) => k),
    datasets: [
      {
        data: entries.map(([, v]) => Number(v.points.toFixed(1))),
        backgroundColor: ['#409EFF', '#67C23A', '#E6A23C', '#F56C6C', '#909399', '#B37FEB', '#79BBFF', '#95D475'],
      },
    ],
  }
})

const pieOptions = {
  responsive: true,
  plugins: { legend: { position: 'bottom' } },
}

// ---- Rule ranking ----
const ruleRanking = computed(() => {
  const map = {}
  rangeRecords.value.forEach((r) => {
    if (!r.rule) return
    const id = r.rule.id
    if (!map[id]) map[id] = { name: r.rule.name, category: r.rule.category, points: 0, count: 0 }
    map[id].points = Number((map[id].points + r.earnedPoints).toFixed(1))
    map[id].count++
  })
  return Object.values(map)
    .map((r) => ({ ...r, points: Number(r.points.toFixed(1)) }))
    .sort((a, b) => b.points - a.points)
})
</script>
