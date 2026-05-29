<template>
  <div class="dashboard">
    <div class="dashboard-header">
      <div class="dashboard-title">集装箱流转分析平台 - 堆场热力图</div>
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
          <el-row :gutter="16">
            <el-col :span="24">
              <div class="chart-card" style="height: 120px">
                <el-row :gutter="20">
                  <el-col :span="6">
                    <div class="yard-stat">
                      <span class="yard-stat-label">总箱位</span>
                      <span class="yard-stat-value">{{ yardStats.totalSlots }}</span>
                    </div>
                  </el-col>
                  <el-col :span="6">
                    <div class="yard-stat">
                      <span class="yard-stat-label">已用箱位</span>
                      <span class="yard-stat-value">{{ yardStats.usedSlots }}</span>
                    </div>
                  </el-col>
                  <el-col :span="6">
                    <div class="yard-stat">
                      <span class="yard-stat-label">利用率</span>
                      <span class="yard-stat-value">{{ yardStats.utilizationRate }}%</span>
                    </div>
                  </el-col>
                  <el-col :span="6">
                    <div class="yard-stat">
                      <span class="yard-stat-label">预警区域</span>
                      <span class="yard-stat-value" style="color: #f5222d">{{ yardStats.warningAreas }}</span>
                    </div>
                  </el-col>
                </el-row>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="16">
              <div class="chart-card" style="height: 500px">
                <div class="chart-title">堆场箱位热力图</div>
                <div ref="heatmapChart" class="heatmap-container"></div>
              </div>
            </el-col>
            <el-col :span="8">
              <div class="chart-card" style="height: 500px">
                <div class="chart-title">区域利用率排行</div>
                <div ref="blockChart" class="block-chart-container"></div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">箱位详情</div>
                <div class="legend-bar">
                  <span class="legend-title">图例：</span>
                  <span class="legend-item"><span class="legend-color low"></span> 空闲 (&lt;30%)</span>
                  <span class="legend-item"><span class="legend-color medium"></span> 正常 (30%-70%)</span>
                  <span class="legend-item"><span class="legend-color high"></span> 繁忙 (70%-90%)</span>
                  <span class="legend-item"><span class="legend-color warning"></span> 预警 (&gt;90%)</span>
                </div>
                <el-table :data="yardDetailList" size="small" :header-cell-style="tableHeaderStyle" :cell-style="tableCellStyle" max-height="300">
                  <el-table-column prop="position" label="位置" width="100" />
                  <el-table-column prop="block" label="区域" width="80" />
                  <el-table-column prop="bay" label="倍位" width="80" />
                  <el-table-column prop="total" label="总箱位" width="80" />
                  <el-table-column prop="occupied" label="已占用" width="80" />
                  <el-table-column prop="utilizationRate" label="利用率(%)" width="100">
                    <template #default="{ row }">
                      <el-tag :type="getUtilizationType(row.utilizationRate)" size="small">
                        {{ row.utilizationRate }}
                      </el-tag>
                    </template>
                  </el-table-column>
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
import { getYardHeatmap, getStorageAnalysis } from '@/api'

const route = useRoute()
const activeMenu = ref('/heatmap')
const currentTime = ref('')

const heatmapChart = ref(null)
const blockChart = ref(null)

let heatmapChartInstance = null
let blockChartInstance = null

const yardStats = ref({
  totalSlots: 0,
  usedSlots: 0,
  utilizationRate: 0,
  warningAreas: 0
})

const yardDetailList = ref([])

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

const getUtilizationType = (rate) => {
  const r = parseFloat(rate)
  if (r < 30) return 'success'
  if (r < 70) return 'info'
  if (r < 90) return 'warning'
  return 'danger'
}

const initHeatmap = (heatmapData) => {
  if (!heatmapChart.value) return
  
  heatmapChartInstance = echarts.init(heatmapChart.value)
  
  const blocks = ['A', 'B', 'C', 'D', 'E', 'F']
  const bays = Array.from({ length: 10 }, (_, i) => String(i + 1).padStart(2, '0'))
  
  const data = heatmapData.map(item => [
    blocks.indexOf(item.block),
    item.bay - 1,
    parseFloat(item.utilizationRate)
  ])

  heatmapChartInstance.setOption({
    tooltip: {
      position: 'top',
      formatter: (params) => {
        const item = heatmapData.find(d => 
          blocks.indexOf(d.block) === params.data[0] && d.bay - 1 === params.data[1]
        )
        if (item) {
          return `位置: ${item.position}<br/>利用率: ${item.utilizationRate}%<br/>已用: ${item.occupied}/${item.total}`
        }
        return ''
      }
    },
    grid: { left: '10%', right: '10%', top: '5%', bottom: '15%' },
    xAxis: {
      type: 'category',
      data: bays,
      splitArea: { show: true },
      axisLabel: { color: '#a0cfff' },
      name: '倍位',
      nameTextStyle: { color: '#a0cfff' }
    },
    yAxis: {
      type: 'category',
      data: blocks,
      splitArea: { show: true },
      axisLabel: { color: '#a0cfff' },
      name: '区块',
      nameTextStyle: { color: '#a0cfff' }
    },
    visualMap: {
      min: 0,
      max: 100,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: '0%',
      textStyle: { color: '#a0cfff' },
      inRange: {
        color: ['#52c41a', '#faad14', '#f5222d']
      }
    },
    series: [{
      name: '利用率',
      type: 'heatmap',
      data: data,
      label: {
        show: true,
        color: '#fff',
        fontSize: 10,
        formatter: (params) => params.data[2] + '%'
      },
      emphasis: {
        itemStyle: {
          shadowBlur: 10,
          shadowColor: 'rgba(0, 0, 0, 0.5)'
        }
      }
    }]
  })
}

const initBlockChart = (storageData) => {
  if (!blockChart.value) return
  
  blockChartInstance = echarts.init(blockChart.value)
  
  const sortedBlocks = [...storageData.byBlock].sort((a, b) => parseFloat(b.rate) - parseFloat(a.rate))
  
  blockChartInstance.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params) => {
        const d = params[0]
        const block = sortedBlocks.find(b => b.block === d.name)
        return `${d.name}区<br/>利用率: ${block.rate}%<br/>已用: ${block.used}/${block.total}`
      }
    },
    grid: { left: '3%', right: '10%', bottom: '3%', top: '3%', containLabel: true },
    xAxis: {
      type: 'value',
      max: 100,
      axisLine: { lineStyle: { color: '#335' } },
      axisLabel: { color: '#a0cfff', formatter: '{value}%' },
      splitLine: { lineStyle: { color: 'rgba(100, 149, 237, 0.1)' } }
    },
    yAxis: {
      type: 'category',
      data: sortedBlocks.map(b => b.block + '区'),
      axisLine: { lineStyle: { color: '#335' } },
      axisLabel: { color: '#a0cfff' }
    },
    series: [{
      type: 'bar',
      data: sortedBlocks.map(b => ({
        value: parseFloat(b.rate),
        itemStyle: {
          color: parseFloat(b.rate) > 85 ? 
            new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: '#ff7875' }, { offset: 1, color: '#f5222d' }]) :
            new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: '#4facfe' }, { offset: 1, color: '#00f2fe' }])
        }
      })),
      barWidth: '60%',
      label: {
        show: true,
        position: 'right',
        color: '#a0cfff',
        formatter: '{c}%'
      }
    }]
  })
}

const loadData = async () => {
  try {
    const [heatmapRes, storageRes] = await Promise.all([
      getYardHeatmap(),
      getStorageAnalysis()
    ])

    const heatmapData = heatmapRes.data
    const storageData = storageRes.data

    yardStats.value = {
      totalSlots: storageData.totalSlots,
      usedSlots: storageData.usedSlots,
      utilizationRate: storageData.utilizationRate,
      warningAreas: heatmapData.filter(d => parseFloat(d.utilizationRate) > 90).length
    }

    yardDetailList.value = heatmapData

    initHeatmap(heatmapData)
    initBlockChart(storageData)
  } catch (error) {
    console.error('加载数据失败:', error)
  }
}

const handleResize = () => {
  heatmapChartInstance?.resize()
  blockChartInstance?.resize()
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
  heatmapChartInstance?.dispose()
  blockChartInstance?.dispose()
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

.heatmap-container {
  width: 100%;
  height: calc(100% - 50px);
}

.block-chart-container {
  width: 100%;
  height: calc(100% - 40px);
}

.yard-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 15px 0;
}

.yard-stat-label {
  font-size: 14px;
  color: #8c9eb5;
  margin-bottom: 8px;
}

.yard-stat-value {
  font-size: 32px;
  font-weight: bold;
  color: #4facfe;
}

.legend-bar {
  display: flex;
  align-items: center;
  margin-bottom: 15px;
  flex-wrap: wrap;
  gap: 15px;
}

.legend-title {
  color: #a0cfff;
  font-size: 14px;
}

.legend-item {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: #8c9eb5;
}

.legend-color {
  display: inline-block;
  width: 16px;
  height: 16px;
  margin-right: 5px;
  border-radius: 3px;
}

.legend-color.low { background: #52c41a; }
.legend-color.medium { background: #1890ff; }
.legend-color.high { background: #faad14; }
.legend-color.warning { background: #f5222d; }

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
</style>
