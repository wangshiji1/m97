<template>
  <div class="dashboard">
    <div class="dashboard-header">
      <div class="dashboard-title">集装箱流转分析平台</div>
      <div class="dashboard-time">
        <el-icon><Timer /></el-icon>
        {{ currentTime }}
      </div>
    </div>

    <div class="main-layout">
      <el-container>
        <el-aside width="200px">
          <el-menu class="nav-menu" :default-active="activeMenu" router>
            <el-menu-item index="/dashboard">
              <el-icon><DataLine /></el-icon>
              <span>可视化大屏</span>
            </el-menu-item>
            <el-menu-item index="/heatmap">
              <el-icon><Grid /></el-icon>
              <span>堆场热力图</span>
            </el-menu-item>
            <el-menu-item index="/report">
              <el-icon><Document /></el-icon>
              <span>多维度报表</span>
            </el-menu-item>
          </el-menu>
        </el-aside>

        <el-main class="main-content">
          <el-row :gutter="16" class="stat-row">
            <el-col :span="6" v-for="stat in statCards" :key="stat.label">
              <div class="stat-card">
                <div class="stat-label">{{ stat.label }}</div>
                <div class="stat-value">{{ stat.value }}{{ stat.unit }}</div>
                <div class="stat-trend" :class="stat.trend > 0 ? 'trend-up' : 'trend-down'">
                  <el-icon v-if="stat.trend > 0"><Top /></el-icon>
                  <el-icon v-else><Bottom /></el-icon>
                  {{ Math.abs(stat.trend) }}%
                </div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="12">
              <div class="chart-card" style="height: 320px">
                <div class="chart-title">箱量趋势分析</div>
                <div ref="volumeChart" class="chart-container"></div>
              </div>
            </el-col>
            <el-col :span="12">
              <div class="chart-card" style="height: 320px">
                <div class="chart-title">堆存时长分布</div>
                <div ref="storageChart" class="chart-container"></div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="8">
              <div class="chart-card" style="height: 300px">
                <div class="chart-title">设备效率</div>
                <div ref="efficiencyChart" class="chart-container"></div>
              </div>
            </el-col>
            <el-col :span="8">
              <div class="chart-card" style="height: 300px">
                <div class="chart-title">车辆拥堵分布</div>
                <div ref="congestionChart" class="chart-container"></div>
              </div>
            </el-col>
            <el-col :span="8">
              <div class="chart-card" style="height: 300px">
                <div class="chart-title">箱型占比</div>
                <div ref="typeChart" class="chart-container"></div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="12">
              <div class="chart-card" style="height: 280px">
                <div class="chart-title">实时车辆状态</div>
                <el-table :data="vehicleList" size="small" :header-cell-style="tableHeaderStyle" :cell-style="tableCellStyle">
                  <el-table-column prop="vehicleNo" label="车牌号" width="100" />
                  <el-table-column prop="status" label="状态" width="80">
                    <template #default="{ row }">
                      <el-tag :type="getStatusType(row.status)" size="small">{{ row.status }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column prop="location" label="位置" width="100" />
                  <el-table-column prop="waitingTime" label="等待(分)" width="80" />
                </el-table>
              </div>
            </el-col>
            <el-col :span="12">
              <div class="chart-card" style="height: 280px">
                <div class="chart-title">设备运行状态</div>
                <el-table :data="equipmentList" size="small" :header-cell-style="tableHeaderStyle" :cell-style="tableCellStyle">
                  <el-table-column prop="name" label="设备名称" width="100" />
                  <el-table-column prop="type" label="类型" width="80" />
                  <el-table-column prop="status" label="状态" width="80">
                    <template #default="{ row }">
                      <el-tag :type="getEquipStatusType(row.status)" size="small">{{ row.status }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column prop="todayOperations" label="今日作业" width="80" />
                  <el-table-column prop="efficiency" label="效率" width="70" />
                </el-table>
              </div>
            </el-col>
          </el-row>
        </el-main>
      </el-container>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import * as echarts from 'echarts'
import { getDashboardData, getVehicleData, getEquipmentData } from '@/api'

const route = useRoute()
const activeMenu = ref('/dashboard')
const currentTime = ref('')

const volumeChart = ref(null)
const storageChart = ref(null)
const efficiencyChart = ref(null)
const congestionChart = ref(null)
const typeChart = ref(null)

let volumeChartInstance = null
let storageChartInstance = null
let efficiencyChartInstance = null
let congestionChartInstance = null
let typeChartInstance = null

const statCards = ref([
  { label: '今日进港', value: 0, unit: '箱', trend: 5.2 },
  { label: '今日出港', value: 0, unit: '箱', trend: -2.1 },
  { label: '在场箱量', value: 0, unit: '箱', trend: 3.8 },
  { label: '堆场利用率', value: 0, unit: '%', trend: 1.5 }
])

const vehicleList = ref([])
const equipmentList = ref([])

const tableHeaderStyle = { background: 'rgba(24, 144, 255, 0.1)', color: '#a0cfff' }
const tableCellStyle = { background: 'transparent', color: '#c0c8d0', border: 'none' }

const updateTime = () => {
  const now = new Date()
  currentTime.value = now.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

const getStatusType = (status) => {
  const map = { '行驶中': 'success', '等待中': 'warning', '装卸中': 'primary', '已离场': 'info' }
  return map[status] || 'info'
}

const getEquipStatusType = (status) => {
  const map = { '运行中': 'success', '待机': 'info', '维护中': 'warning', '故障': 'danger' }
  return map[status] || 'info'
}

const initCharts = (data) => {
  if (volumeChart.value) {
    volumeChartInstance = echarts.init(volumeChart.value)
    volumeChartInstance.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['进港', '出港'], textStyle: { color: '#a0cfff' } },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: data.volume.daily.slice(-14).map(d => d.date.slice(5)),
        axisLine: { lineStyle: { color: '#335' } },
        axisLabel: { color: '#a0cfff' }
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: '#335' } },
        axisLabel: { color: '#a0cfff' },
        splitLine: { lineStyle: { color: 'rgba(100, 149, 237, 0.1)' } }
      },
      series: [
        {
          name: '进港',
          type: 'line',
          smooth: true,
          data: data.volume.daily.slice(-14).map(d => d.inbound),
          itemStyle: { color: '#52c41a' },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(82, 196, 26, 0.3)' }, { offset: 1, color: 'rgba(82, 196, 26, 0.05)' }]) }
        },
        {
          name: '出港',
          type: 'line',
          smooth: true,
          data: data.volume.daily.slice(-14).map(d => d.outbound),
          itemStyle: { color: '#1890ff' },
          areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(24, 144, 255, 0.3)' }, { offset: 1, color: 'rgba(24, 144, 255, 0.05)' }]) }
        }
      ]
    })
  }

  if (storageChart.value) {
    storageChartInstance = echarts.init(storageChart.value)
    const dist = data.storage.durationDistribution
    storageChartInstance.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: Object.keys(dist),
        axisLine: { lineStyle: { color: '#335' } },
        axisLabel: { color: '#a0cfff' }
      },
      yAxis: {
        type: 'value',
        axisLine: { lineStyle: { color: '#335' } },
        axisLabel: { color: '#a0cfff' },
        splitLine: { lineStyle: { color: 'rgba(100, 149, 237, 0.1)' } }
      },
      series: [{
        type: 'bar',
        data: Object.values(dist),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#4facfe' },
            { offset: 1, color: '#00f2fe' }
          ]),
          borderRadius: [4, 4, 0, 0]
        },
        barWidth: '50%'
      }]
    })
  }

  if (efficiencyChart.value) {
    efficiencyChartInstance = echarts.init(efficiencyChart.value)
    const effData = data.efficiency.byType
    efficiencyChartInstance.setOption({
      tooltip: { trigger: 'axis' },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'value',
        max: 50,
        axisLine: { lineStyle: { color: '#335' } },
        axisLabel: { color: '#a0cfff' },
        splitLine: { lineStyle: { color: 'rgba(100, 149, 237, 0.1)' } }
      },
      yAxis: {
        type: 'category',
        data: effData.map(e => e.type),
        axisLine: { lineStyle: { color: '#335' } },
        axisLabel: { color: '#a0cfff' }
      },
      series: [{
        type: 'bar',
        data: effData.map(e => parseFloat(e.avgEfficiency)),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#4facfe' },
            { offset: 1, color: '#00f2fe' }
          ]),
          borderRadius: [0, 4, 4, 0]
        }
      }]
    })
  }

  if (congestionChart.value) {
    congestionChartInstance = echarts.init(congestionChart.value)
    const congData = data.congestion.congestionPoints.slice(0, 5)
    congestionChartInstance.setOption({
      tooltip: { trigger: 'item' },
      radar: {
        indicator: congData.map(c => ({ name: c.location, max: 20 })),
        axisName: { color: '#a0cfff' },
        splitLine: { lineStyle: { color: 'rgba(100, 149, 237, 0.2)' } },
        splitArea: { areaStyle: { color: 'transparent' } }
      },
      series: [{
        type: 'radar',
        data: [{
          value: congData.map(c => c.count),
          name: '拥堵车辆数',
          areaStyle: { color: 'rgba(250, 173, 20, 0.3)' },
          lineStyle: { color: '#faad14' },
          itemStyle: { color: '#faad14' }
        }]
      }]
    })
  }

  if (typeChart.value) {
    typeChartInstance = echarts.init(typeChart.value)
    typeChartInstance.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: {
        orient: 'vertical',
        right: 10,
        top: 'center',
        textStyle: { color: '#a0cfff' }
      },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['40%', '50%'],
        data: data.volume.byType.map(t => ({ value: t.count, name: t.type })),
        emphasis: { itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0, 0, 0, 0.5)' } },
        itemStyle: {
          borderRadius: 4,
          borderColor: '#0f1c30',
          borderWidth: 2
        },
        label: { color: '#a0cfff' }
      }]
    })
  }
}

const loadData = async () => {
  try {
    const [dashboardRes, vehicleRes, equipmentRes] = await Promise.all([
      getDashboardData(),
      getVehicleData({ pageSize: 5 }),
      getEquipmentData({ pageSize: 5 })
    ])

    const data = dashboardRes.data
    statCards.value = [
      { label: '今日进港', value: data.summary.todayIn, unit: '箱', trend: parseFloat(data.summary.volumeTrend) || 0 },
      { label: '今日出港', value: data.summary.todayOut, unit: '箱', trend: -1.2 },
      { label: '在场箱量', value: data.summary.totalInYard, unit: '箱', trend: 2.5 },
      { label: '堆场利用率', value: data.summary.utilizationRate, unit: '%', trend: 1.8 }
    ]

    vehicleList.value = vehicleRes.data.slice(0, 6)
    equipmentList.value = equipmentRes.data.slice(0, 6)

    initCharts(data)
  } catch (error) {
    console.error('加载数据失败:', error)
  }
}

const handleResize = () => {
  volumeChartInstance?.resize()
  storageChartInstance?.resize()
  efficiencyChartInstance?.resize()
  congestionChartInstance?.resize()
  typeChartInstance?.resize()
}

let timeInterval = null

onMounted(() => {
  updateTime()
  timeInterval = setInterval(updateTime, 1000)
  loadData()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  clearInterval(timeInterval)
  window.removeEventListener('resize', handleResize)
  volumeChartInstance?.dispose()
  storageChartInstance?.dispose()
  efficiencyChartInstance?.dispose()
  congestionChartInstance?.dispose()
  typeChartInstance?.dispose()
})
</script>

<style scoped>
.dashboard {
  min-height: 100vh;
}

.main-layout {
  height: calc(100vh - 65px);
}

.main-layout :deep(.el-container) {
  height: 100%;
}

.main-layout :deep(.el-aside) {
  height: 100%;
  overflow-y: auto;
}

.main-content {
  height: 100%;
  overflow-y: auto;
}

.stat-row {
  margin-bottom: 16px;
}

.chart-container {
  width: 100%;
  height: calc(100% - 40px);
}

.main-content :deep(.el-table) {
  background: transparent;
}

.main-content :deep(.el-table th) {
  background: rgba(24, 144, 255, 0.1) !important;
}

.main-content :deep(.el-table tr) {
  background: transparent !important;
}

.main-content :deep(.el-table td) {
  border-bottom: 1px solid rgba(100, 149, 237, 0.1);
}

.main-content :deep(.el-table--border::after),
.main-content :deep(.el-table--group::after) {
  background-color: transparent;
}

.main-content :deep(.el-table::before) {
  background-color: transparent;
}
</style>
