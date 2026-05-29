<template>
  <div class="dashboard">
    <div class="dashboard-header">
      <div class="dashboard-title">集装箱流转分析平台 - 智能预测</div>
      <div class="dashboard-time">{{ currentTime }}</div>
    </div>
    <div class="main-layout">
      <el-container>
        <el-aside width="200px">
          <el-menu class="nav-menu" :default-active="activeMenu" router>
            <el-menu-item index="/dashboard"><el-icon><DataLine /></el-icon><span>可视化大屏</span></el-menu-item>
            <el-menu-item index="/heatmap"><el-icon><Grid /></el-icon><span>堆场热力图</span></el-menu-item>
            <el-menu-item index="/report"><el-icon><Document /></el-icon><span>多维度报表</span></el-menu-item>
            <el-menu-item index="/prediction"><el-icon><TrendCharts /></el-icon><span>智能预测</span></el-menu-item>
            <el-menu-item index="/optimization"><el-icon><SetUp /></el-icon><span>优化建议</span></el-menu-item>
            <el-menu-item index="/daily-report"><el-icon><Bell /></el-icon><span>运营日报</span></el-menu-item>
          </el-menu>
        </el-aside>
        <el-main class="main-content">
          <el-row :gutter="16">
            <el-col :span="6" v-for="item in summaryCards" :key="item.label">
              <div class="stat-card">
                <div class="stat-label">{{ item.label }}</div>
                <div class="stat-value" :style="{ color: item.color || '#4facfe' }">{{ item.value }}{{ item.unit }}</div>
                <div class="stat-trend" :class="item.trend > 0 ? 'trend-up' : 'trend-down'">{{ item.desc }}</div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top:16px">
            <el-col :span="14">
              <div class="chart-card" style="height:380px">
                <div class="chart-title">箱量预测趋势（历史+预测）</div>
                <div ref="forecastChart" class="chart-container"></div>
              </div>
            </el-col>
            <el-col :span="10">
              <div class="chart-card" style="height:380px">
                <div class="chart-title">周期性分析</div>
                <div ref="seasonChart" class="chart-container"></div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top:16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">资源调配建议</div>
                <div class="suggestion-list">
                  <div v-for="(s, i) in suggestions" :key="i" class="suggestion-item">
                    <div class="suggestion-header">
                      <el-tag :type="s.level === '紧急' ? 'danger' : s.level === '重要' ? 'warning' : 'info'" size="small">{{ s.level }}</el-tag>
                      <span class="suggestion-type">{{ s.type }}</span>
                      <span class="suggestion-title">{{ s.title }}</span>
                    </div>
                    <div class="suggestion-detail">{{ s.detail }}</div>
                    <div class="suggestion-actions" v-if="s.actions">
                      <span class="action-label">建议操作：</span>
                      <el-tag v-for="(a, ai) in s.actions" :key="ai" size="small" type="info" style="margin-right:8px">{{ a }}</el-tag>
                    </div>
                  </div>
                </div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top:16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">7天预测明细</div>
                <el-table :data="forecastTable" size="small" :header-cell-style="thStyle" :cell-style="tdStyle">
                  <el-table-column prop="date" label="日期" width="120" />
                  <el-table-column prop="dayOfWeek" label="星期" width="80" />
                  <el-table-column prop="predictedInbound" label="预测进港" width="100" sortable />
                  <el-table-column prop="predictedOutbound" label="预测出港" width="100" sortable />
                  <el-table-column prop="predictedTotal" label="预测总量" width="100" sortable />
                  <el-table-column prop="confidence" label="置信度" width="100">
                    <template #default="{ row }">
                      <el-progress :percentage="row.confidence * 100" :stroke-width="8" color="#4facfe" />
                    </template>
                  </el-table-column>
                  <el-table-column prop="seasonIndex" label="季节指数" width="100" />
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
import * as echarts from 'echarts'
import { getPrediction } from '@/api'

const activeMenu = ref('/prediction')
const currentTime = ref('')
const forecastChart = ref(null)
const seasonChart = ref(null)
let forecastChartInstance = null
let seasonChartInstance = null

const summaryCards = ref([])
const suggestions = ref([])
const forecastTable = ref([])
const thStyle = { background: 'rgba(24,144,255,0.1)', color: '#a0cfff' }
const tdStyle = { background: 'transparent', color: '#c0c8d0' }

const updateTime = () => {
  currentTime.value = new Date().toLocaleString('zh-CN')
}

const loadData = async () => {
  try {
    const res = await getPrediction({ days: 7 })
    const d = res.data
    const fc = d.forecast || []
    forecastTable.value = fc

    const trendDir = d.trend?.total?.direction || '平稳'
    const trendSlope = d.trend?.total?.slope || 0
    const avgPred = fc.length > 0 ? Math.round(fc.reduce((s, f) => s + f.predictedTotal, 0) / fc.length) : 0
    const peakVal = fc.length > 0 ? Math.max(...fc.map(f => f.predictedTotal)) : 0

    summaryCards.value = [
      { label: '趋势方向', value: trendDir, unit: '', color: trendDir === '上升' ? '#52c41a' : trendDir === '下降' ? '#f5222d' : '#faad14', desc: `斜率 ${trendSlope}` },
      { label: '7日均预测', value: avgPred, unit: '箱', desc: '综合模型' },
      { label: '预测峰值', value: peakVal, unit: '箱', desc: fc.length > 0 ? fc.find(f => f.predictedTotal === peakVal)?.date : '' },
      { label: 'R²拟合度', value: d.trend?.total?.r2 || 0, unit: '', desc: '回归拟合优度' }
    ]

    suggestions.value = d.resourceSuggestions || []

    initForecastChart(d)
    initSeasonChart(d.seasonality)
  } catch (e) {
    console.error(e)
  }
}

const initForecastChart = (data) => {
  if (!forecastChart.value) return
  forecastChartInstance = echarts.init(forecastChart.value)
  const fc = data.forecast || []
  const histDates = data.historicalDays ? [] : []
  
  forecastChartInstance.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['预测进港', '预测出港', '预测总量', '置信区间'], textStyle: { color: '#a0cfff' } },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: { type: 'category', data: fc.map(f => f.date.slice(5)), axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' } },
    yAxis: { type: 'value', axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' }, splitLine: { lineStyle: { color: 'rgba(100,149,237,0.1)' } } },
    series: [
      { name: '预测进港', type: 'bar', data: fc.map(f => f.predictedInbound), itemStyle: { color: '#52c41a' } },
      { name: '预测出港', type: 'bar', data: fc.map(f => f.predictedOutbound), itemStyle: { color: '#1890ff' } },
      { name: '预测总量', type: 'line', data: fc.map(f => f.predictedTotal), itemStyle: { color: '#faad14' }, lineStyle: { width: 2, type: 'dashed' } },
      { name: '置信区间', type: 'line', data: fc.map(f => Math.round(f.predictedTotal * f.confidence)), itemStyle: { color: 'rgba(79,172,254,0.5)' }, areaStyle: { color: 'rgba(79,172,254,0.1)' }, lineStyle: { type: 'dotted' } }
    ]
  })
}

const initSeasonChart = (seasonality) => {
  if (!seasonChart.value || !seasonality) return
  seasonChartInstance = echarts.init(seasonChart.value)
  const days = Object.values(seasonality).sort((a, b) => {
    const order = ['周一','周二','周三','周四','周五','周六','周日']
    return order.indexOf(a.dayName) - order.indexOf(b.dayName)
  })
  
  seasonChartInstance.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: { type: 'category', data: days.map(d => d.dayName), axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' } },
    yAxis: { type: 'value', name: '季节指数', axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' }, splitLine: { lineStyle: { color: 'rgba(100,149,237,0.1)' } } },
    series: [{
      type: 'bar',
      data: days.map(d => ({
        value: d.index,
        itemStyle: { color: d.index > 1.1 ? '#f5222d' : d.index < 0.9 ? '#52c41a' : '#1890ff' }
      })),
      label: { show: true, position: 'top', color: '#a0cfff', formatter: '{c}' },
      barWidth: '50%'
    }]
  })
}

const handleResize = () => { forecastChartInstance?.resize(); seasonChartInstance?.resize() }
let timer = null
onMounted(() => { updateTime(); timer = setInterval(updateTime, 1000); loadData(); window.addEventListener('resize', handleResize) })
onUnmounted(() => { clearInterval(timer); window.removeEventListener('resize', handleResize); forecastChartInstance?.dispose(); seasonChartInstance?.dispose() })
</script>

<style scoped>
.dashboard { min-height: 100vh; }
.main-layout { height: calc(100vh - 65px); }
.main-layout :deep(.el-container) { height: 100%; }
.main-layout :deep(.el-aside) { height: 100%; overflow-y: auto; }
.main-content { height: 100%; overflow-y: auto; }
.chart-container { width: 100%; height: calc(100% - 40px); }
.suggestion-list { display: flex; flex-direction: column; gap: 12px; }
.suggestion-item { background: rgba(24,144,255,0.05); border: 1px solid rgba(100,149,237,0.2); border-radius: 8px; padding: 15px; }
.suggestion-header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.suggestion-type { color: #4facfe; font-weight: 500; }
.suggestion-title { color: #fff; font-weight: 500; }
.suggestion-detail { color: #8c9eb5; font-size: 13px; line-height: 1.6; margin-bottom: 8px; }
.suggestion-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.action-label { color: #a0cfff; font-size: 13px; margin-right: 4px; }
.main-content :deep(.el-table) { background: transparent; }
.main-content :deep(.el-table th) { background: rgba(24,144,255,0.1) !important; }
.main-content :deep(.el-table tr) { background: transparent !important; }
.main-content :deep(.el-table td) { border-bottom: 1px solid rgba(100,149,237,0.1); }
</style>
