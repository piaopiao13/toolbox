<template>
  <div id="app-container">
    <el-menu
      :default-active="route.path"
      mode="horizontal"
      router
      class="app-header"
    >
      <el-menu-item index="/points">
        <el-icon><Coin /></el-icon>
        <span>积分激励系统</span>
      </el-menu-item>
      <el-menu-item index="/decision">
        <el-icon><Select /></el-icon>
        <span>决策计算器</span>
      </el-menu-item>
      <el-menu-item index="/data" style="margin-left: auto">
        <el-icon><DataAnalysis /></el-icon>
        <span>数据管理</span>
      </el-menu-item>
    </el-menu>
    <div class="app-content">
      <router-view />
    </div>
  </div>
</template>

<script setup>
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<style scoped>
#app-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-header {
  padding: 0 20px;
  border-bottom: 1px solid var(--el-border-color-light);
}

.app-content {
  flex: 1;
  padding: 20px;
  background: var(--el-bg-color-page);
}
</style>
