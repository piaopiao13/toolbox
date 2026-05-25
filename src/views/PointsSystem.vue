<template>
  <div class="page-container">
    <el-tabs v-model="activeTab" type="border-card">
      <el-tab-pane label="每日记录" name="daily">
        <DailyRecord />
      </el-tab-pane>
      <el-tab-pane label="规则管理" name="rules">
        <RuleManager />
      </el-tab-pane>
      <el-tab-pane label="特殊日" name="special">
        <SpecialDaySetting />
      </el-tab-pane>
      <el-tab-pane label="统计" name="stats">
        <PointsStats />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import DailyRecord from '../components/points/DailyRecord.vue'
import RuleManager from '../components/points/RuleManager.vue'
import SpecialDaySetting from '../components/points/SpecialDaySetting.vue'
import PointsStats from '../components/points/PointsStats.vue'

const activeTab = ref('daily')
</script>
