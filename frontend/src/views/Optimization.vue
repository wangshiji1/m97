<template>
  <div class="dashboard">
    <div class="dashboard-header">
      <div class="dashboard-title">集装箱流转分析平台 - 优化建议</div>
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
            <el-col :span="6" v-for="card in summaryCards" :key="card.label">
              <div class="stat-card">
                <div class="stat-label">{{ card.label }}</div>
                <div class="stat-value" :style="{ color: card.color || '#4facfe' }">{{ card.value }}</div>
                <div class="stat-trend" style="color:#8c9eb5">{{ card.desc }}</div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top:16px">
            <el-col :span="8">
              <div class="chart-card" style="height:340px">
                <div class="chart-title">区域利用率对比</div>
                <div ref="utilChart" class="chart-container"></div>
              </div>
            </el-col>
            <el-col :span="16">
              <div class="chart-card" style="height:340px">
                <div class="chart-title">拥堵风险评估</div>
                <div ref="riskChart" class="chart-container"></div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top:16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">货位分配计划</div>
                <el-table :data="slotPlanData" size="small" :header-cell-style="thStyle" :cell-style="tdStyle">
                  <el-table-column prop="block" label="区域" width="80" />
                  <el-table-column prop="total" label="总箱位" width="80" />
                  <el-table-column prop="occupied" label="已占用" width="80" />
                  <el-table-column prop="available" label="可用" width="80" />
                  <el-table-column prop="suggestedAllocation" label="建议分配" width="100" />
                  <el-table-column prop="priority" label="分配策略" width="120">
                    <template #default="{ row }">
                      <el-tag :type="row.priority === '优先分配' ? 'success' : 'warning'" size="small">{{ row.priority }}</el-tag>
                    </template>
                  </el-table-column>
                </el-table>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top:16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">优化建议清单（{{ suggestions.length }}条）</div>
                <div class="suggestion-list">
                  <div v-for="(s, i) in suggestions" :key="i" class="suggestion-item" :class="{ 'urgent': s.level === '紧急' }">
                    <div class="suggestion-header">
                      <el-tag :type="s.level === '紧急' ? 'danger' : s.level === '重要' ? 'warning' : 'info'" size="small">{{ s.level }}</el-tag>
                      <span class="suggestion-type">{{ s.type }}</span>
                      <span class="suggestion-title">{{ s.title }}</span>
                    </div>
                    <div class="suggestion-detail">{{ s.detail }}</div>
                    <div class="suggestion-benefit" v-if="s.expectedBenefit">
                      <el-icon style="color:#52c41a"><CircleCheck /></el-icon>
                      <span>预期收益：{{ s.expectedBenefit }}</span>
                    </div>
                    <div class="suggestion-actions" v-if="s.actions">
                      <span class="action-label">建议操作：</span>
                      <el-tag v-for="(a, ai) in s.actions" :key="ai" size="small" type="info" style="margin-right:8px">{{ a }}</el-tag>
                    </div>
                    <div v-if="s.transfers && s.transfers.length" class="transfer-list">
                      <span class="action-label">箱位转移方案：</span>
                      <div v-for="(t, ti) in s.transfers" :key="ti" class="transfer-item">
                        {{ t.from }}区 → {{ t.to }}区，{{ t.count }}箱（{{ t.reason }}）
                      </div>
                    </div>
                  </div>
                </div>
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
import { getYardOptimization } from '@/api'

const activeMenu = ref('/optimization')
const currentTime = ref('')
const utilChart = ref(null)
const riskChart = ref(null)
let utilChartInstance = null
let riskChartInstance = null

const summaryCards = ref([])
const suggestions = ref([])
const slotPlanData = ref([])
const thStyle = { background: 'rgba(24,144,255,0.1)', color: '#a0cfff' }
const tdStyle = { background: 'transparent', color: '#c0c8d0' }

const updateTime = () => { currentTime.value = new Date().toLocaleString('zh-CN') }

const loadData = async () => {
  try {
    const res = await getYardOptimization()
    const d = res.data
    
    suggestions.value = d.suggestions || []
    slotPlanData.value = d.slotPlan?.blockPlan ? Object.entries(d.slotPlan.blockPlan).map(([block, info]) => ({ block, ...info })) : []
    
    const urg = d.suggestions?.filter(s => s.level === '紧急').length || 0
    const imp = d.suggestions?.filter(s => s.level === '重要').length || 0
    summaryCards.value = [
      { label: '建议总数', value: d.suggestions?.length || 0, desc: '优化建议', color: '#4facfe' },
      { label: '紧急项', value: urg, desc: '需立即处理', color: '#f5222d' },
      { label: '重要项', value: imp, desc: '需尽快处理', color: '#faad14' },
      { label: '拥堵风险', value: d.congestionRisk?.overallRisk || '低', desc: d.congestionRisk?.recommendation || '', color: d.congestionRisk?.overallRisk === '高' ? '#f5222d' : '#52c41a' }
    ]
    
    initUtilChart(d.analysis || {})
    initRiskChart(d.congestionRisk || {})
  } catch (e) { console.error(e) }
}

const initUtilChart = (analysis) => {
  if (!utilChart.value) return
  utilChartInstance = echarts.init(utilChart.value)
  const blocks = Object.keys(analysis)
  
  utilChartInstance.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['利用率', '长期堆存'], textStyle: { color: '#a0cfff' } },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: { type: 'category', data: blocks.map(b => b + '区'), axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' } },
    yAxis: { type: 'value', max: 100, axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff', formatter: '{value}%' }, splitLine: { lineStyle: { color: 'rgba(100,149,237,0.1)' } } },
    series: [
      { name: '利用率', type: 'bar', data: blocks.map(b => parseFloat(analysis[b]?.rate || 0)), itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#4facfe' }, { offset: 1, color: '#00f2fe' }]) }, label: { show: true, position: 'top', color: '#a0cfff', formatter: '{c}%' } },
      { name: '长期堆存', type: 'line', data: blocks.map(b => analysis[b]?.longStayCount || 0), itemStyle: { color: '#f5222d' }, yAxisIndex: 0 }
    ]
  })
}

const initRiskChart = (risk) => {
  if (!riskChart.value) return
  riskChartInstance = echarts.init(riskChart.value)
  const locs = risk.locations || {}
  const locNames = Object.keys(locs)
  
  riskChartInstance.setOption({
    tooltip: { trigger: 'axis' },
    legend: { data: ['等待车辆', '平均等待时间(分)'], textStyle: { color: '#a0cfff' } },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: { type: 'category', data: locNames, axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' } },
    yAxis: [
      { type: 'value', name: '车辆数', axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' }, splitLine: { lineStyle: { color: 'rgba(100,149,237,0.1)' } } },
      { type: 'value', name: '等待时间', axisLine: { lineStyle: { color: '#335' } }, axisLabel: { color: '#a0cfff' } }
    ],
    series: [
      { name: '等待车辆', type: 'bar', data: locNames.map(l => locs[l]?.waitingCount || 0), itemStyle: { color: '#faad14' } },
      { name: '平均等待时间(分)', type: 'line', yAxisIndex: 1, data: locNames.map(l => locs[l]?.avgWaitTime || 0), itemStyle: { color: '#f5222d' } }
    ]
  })
}

const handleResize = () => { utilChartInstance?.resize(); riskChartInstance?.resize() }
let timer = null
onMounted(() => { updateTime(); timer = setInterval(updateTime, 1000); loadData(); window.addEventListener('resize', handleResize) })
onUnmounted(() => { clearInterval(timer); window.removeEventListener('resize', handleResize); utilChartInstance?.dispose(); riskChartInstance?.dispose() })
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
.suggestion-item.urgent { border-color: rgba(245,34,45,0.4); background: rgba(245,34,45,0.05); }
.suggestion-header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.suggestion-type { color: #4facfe; font-weight: 500; }
.suggestion-title { color: #fff; font-weight: 500; }
.suggestion-detail { color: #8c9eb5; font-size: 13px; line-height: 1.6; margin-bottom: 8px; }
.suggestion-benefit { color: #52c41a; font-size: 13px; margin-bottom: 8px; display: flex; align-items: center; gap: 4px; }
.suggestion-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.action-label { color: #a0cfff; font-size: 13px; margin-right: 4px; }
.transfer-list { margin-top: 8px; }
.transfer-item { color: #8c9eb5; font-size: 13px; padding: 4px 0 4px 12px; }
.main-content :deep(.el-table) { background: transparent; }
.main-content :deep(.el-table th) { background: rgba(24,144,255,0.1) !important; }
.main-content :deep(.el-table tr) { background: transparent !important; }
.main-content :deep(.el-table td) { border-bottom: 1px solid rgba(100,149,237,0.1); }
</style>
