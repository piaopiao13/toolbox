<template>
  <div class="page-container">
    <el-row :gutter="20">
      <!-- Left sidebar: decision list -->
      <el-col :xs="24" :sm="8" :md="6">
        <DecisionList @select="onSelectDecision" @refresh="selectedId = null" />
      </el-col>
      <!-- Main area: matrix -->
      <el-col :xs="24" :sm="16" :md="18">
        <DecisionMatrix v-if="selectedId" :decision-id="selectedId" />
        <el-empty v-else description="请选择一个决策场景，或创建一个新的" />
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import DecisionList from '../components/decision/DecisionList.vue'
import DecisionMatrix from '../components/decision/DecisionMatrix.vue'

const selectedId = ref(null)

function onSelectDecision(id) {
  selectedId.value = id
}
</script>
