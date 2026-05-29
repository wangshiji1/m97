<template>
  <div class="dashboard">
    <div class="dashboard-header">
      <div class="dashboard-title">集装箱流转分析平台 - 多维度报表</div>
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
        </el-menu>
        </el-aside>

        <el-main class="main-content">
          <div class="chart-card">
            <div class="chart-title">查询条件</div>
            <el-form :inline="true" :model="queryForm" class="query-form">
              <el-form-item label="开始日期">
                <el-date-picker
                  v-model="queryForm.startDate"
                  type="date"
                  placeholder="选择开始日期"
                  value-format="YYYY-MM-DD"
                />
              </el-form-item>
              <el-form-item label="结束日期">
                <el-date-picker
                  v-model="queryForm.endDate"
                  type="date"
                  placeholder="选择结束日期"
                  value-format="YYYY-MM-DD"
                />
              </el-form-item>
              <el-form-item label="箱型">
                <el-select v-model="queryForm.containerType" placeholder="全部" clearable style="width: 120px">
                  <el-option label="20GP" value="20GP" />
                  <el-option label="40GP" value="40GP" />
                  <el-option label="40HQ" value="40HQ" />
                  <el-option label="45HQ" value="45HQ" />
                </el-select>
              </el-form-item>
              <el-form-item label="状态">
                <el-select v-model="queryForm.status" placeholder="全部" clearable style="width: 120px">
                  <el-option label="正常" value="正常" />
                  <el-option label="查验" value="查验" />
                  <el-option label="异常" value="异常" />
                </el-select>
              </el-form-item>
              <el-form-item label="闸口">
                <el-select v-model="queryForm.gateNo" placeholder="全部" clearable style="width: 120px">
                  <el-option label="G1" value="G1" />
                  <el-option label="G2" value="G2" />
                  <el-option label="G3" value="G3" />
                  <el-option label="G4" value="G4" />
                  <el-option label="G5" value="G5" />
                </el-select>
              </el-form-item>
              <el-form-item label="方向">
                <el-select v-model="queryForm.direction" placeholder="全部" clearable style="width: 100px">
                  <el-option label="进港" value="进港" />
                  <el-option label="出港" value="出港" />
                </el-select>
              </el-form-item>
              <el-form-item label="统计维度">
                <el-select v-model="queryForm.dimension" style="width: 120px">
                  <el-option label="按日期" value="date" />
                  <el-option label="按箱型" value="type" />
                  <el-option label="按闸口" value="gate" />
                  <el-option label="按状态" value="status" />
                </el-select>
              </el-form-item>
              <el-form-item>
                <el-button type="primary" @click="handleQuery" :loading="loading">
                  <el-icon><Search /></el-icon>
                  查询
                </el-button>
                <el-button @click="handleReset">重置</el-button>
                <el-button type="success" @click="handleExport">
                  <el-icon><Download /></el-icon>
                  导出
                </el-button>
              </el-form-item>
            </el-form>
          </div>

          <el-row :gutter="16" style="margin-top: 16px" v-if="queryHint">
            <el-col :span="24">
              <el-alert
                :title="queryHint"
                type="warning"
                :closable="false"
                show-icon
                style="background: rgba(250, 173, 20, 0.1); border-color: rgba(250, 173, 20, 0.3);"
              />
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="24">
              <div class="chart-card" style="height: 350px">
                <div class="chart-title">
                  数据统计图
                  <el-tag v-if="isRelaxedQuery" type="warning" size="small" style="margin-left: 10px;">智能匹配</el-tag>
                </div>
                <div ref="reportChart" class="report-chart-container"></div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="6">
              <div class="stat-card">
                <div class="stat-label">总记录数</div>
                <div class="stat-value">{{ reportSummary.totalRecords }}</div>
              </div>
            </el-col>
            <el-col :span="6">
              <div class="stat-card">
                <div class="stat-label">进港总数</div>
                <div class="stat-value">{{ reportSummary.totalInbound }}</div>
              </div>
            </el-col>
            <el-col :span="6">
              <div class="stat-card">
                <div class="stat-label">出港总数</div>
                <div class="stat-value">{{ reportSummary.totalOutbound }}</div>
              </div>
            </el-col>
            <el-col :span="6">
              <div class="stat-card">
                <div class="stat-label">日均箱量</div>
                <div class="stat-value">{{ reportSummary.dailyAvg }}</div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">报表详情</div>
                <el-table :data="reportData" size="small" :header-cell-style="tableHeaderStyle" :cell-style="tableCellStyle" max-height="400" border>
                  <el-table-column prop="key" label="维度" width="150" />
                  <el-table-column prop="total" label="总箱量" width="100" sortable />
                  <el-table-column prop="inbound" label="进港" width="100" sortable />
                  <el-table-column prop="outbound" label="出港" width="100" sortable />
                  <el-table-column v-if="queryForm.dimension === 'type' || queryForm.dimension === 'status'" prop="percentage" label="占比(%)" width="100" />
                  <el-table-column v-if="queryForm.dimension === 'date'" prop="avgWeight" label="平均重量" width="120">
                    <template #default="{ row }">
                      {{ row.avgWeight ? row.avgWeight.toFixed(0) + ' kg' : '-' }}
                    </template>
                  </el-table-column>
                  <el-table-column label="操作" width="100">
                    <template #default="{ row }">
                      <el-button type="primary" link size="small" @click="viewDetail(row)">详情</el-button>
                    </template>
                  </el-table-column>
                </el-table>
                <el-empty v-if="reportData.length === 0" description="暂无数据" style="padding: 40px 0;">
                  <template #image>
                    <el-icon size="60"><DataLine /></el-icon>
                  </template>
                  <template #description>
                    <span style="color: #a0cfff;">未找到匹配数据，请尝试调整查询条件</span>
                  </template>
                </el-empty>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top: 16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">箱流明细</div>
                <el-table :data="containerList" size="small" :header-cell-style="tableHeaderStyle" :cell-style="tableCellStyle" max-height="350" border>
                  <el-table-column prop="containerNo" label="箱号" width="120" />
                  <el-table-column prop="type" label="箱型" width="80" />
                  <el-table-column prop="status" label="状态" width="100">
                    <template #default="{ row }">
                      <el-tag :type="getStatusType(row.status)" size="small">{{ row.status }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column prop="location" label="位置" width="100" />
                  <el-table-column prop="storageDays" label="堆存天数" width="100" sortable />
                  <el-table-column prop="origin" label="起运港" width="100" />
                  <el-table-column prop="destination" label="目的港" width="100" />
                  <el-table-column prop="enterTime" label="进港时间" width="160" />
                  <el-table-column prop="leaveTime" label="出港时间" width="160">
                    <template #default="{ row }">
                      {{ row.leaveTime || '-' }}
                    </template>
                  </el-table-column>
                </el-table>
                <el-pagination
                  v-model:current-page="pagination.page"
                  v-model:page-size="pagination.pageSize"
                  :total="pagination.total"
                  :page-sizes="[10, 20, 50, 100]"
                  layout="total, sizes, prev, pager, next, jumper"
                  @size-change="handleSizeChange"
                  @current-change="handlePageChange"
                  style="margin-top: 15px; justify-content: flex-end; display: flex;"
                />
              </div>
            </el-col>
          </el-row>
        </el-main>
      </el-container>
    </div>

    <el-dialog v-model="detailDialogVisible" title="详情查看" width="600px">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="维度">{{ currentDetail?.key }}</el-descriptions-item>
        <el-descriptions-item label="总箱量">{{ currentDetail?.total }}</el-descriptions-item>
        <el-descriptions-item label="进港">{{ currentDetail?.inbound }}</el-descriptions-item>
        <el-descriptions-item label="出港">{{ currentDetail?.outbound }}</el-descriptions-item>
        <el-descriptions-item v-if="currentDetail?.percentage" label="占比">{{ currentDetail?.percentage }}%</el-descriptions-item>
      </el-descriptions>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, reactive, watch } from 'vue'
import { useRoute } from 'vue-router'
import * as echarts from 'echarts'
import { getReport, getContainerData } from '@/api'
import { ElMessage } from 'element-plus'

const route = useRoute()
const activeMenu = ref('/report')
const currentTime = ref('')
const reportChart = ref(null)
let reportChartInstance = null

const loading = ref(false)
const queryHint = ref('')
const isRelaxedQuery = ref(false)

const queryForm = reactive({
  startDate: '',
  endDate: '',
  containerType: '',
  status: '',
  gateNo: '',
  direction: '',
  dimension: 'date'
})

const reportData = ref([])
const containerList = ref([])
const reportSummary = ref({
  totalRecords: 0,
  totalInbound: 0,
  totalOutbound: 0,
  totalRecords: 0,
  dailyAvg: 0
})

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const detailDialogVisible = ref(false)
const currentDetail = ref(null)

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
  const map = { '在港堆存': 'info', '装船中': 'primary', '卸船中': 'success', '中转中': 'warning', '已出港': 'info' }
  return map[status] || 'info'
}

const initChart = () => {
  if (!reportChart.value) return
  
  reportChartInstance = echarts.init(reportChart.value)
  updateChart()
}

const updateChart = () => {
  if (!reportChartInstance) return

  if (reportData.value.length === 0) {
    reportChartInstance.clear()
    reportChartInstance.setOption({
      title: {
        text: '暂无数据',
        left: 'center',
        top: 'center',
        textStyle: { color: '#a0cfff' }
      }
    })
    return
  }

  const sortedData = [...reportData.value].sort((a, b) => a.key.localeCompare(b.key))
  const xAxisData = sortedData.map(d => d.key)
  const inboundData = sortedData.map(d => d.inbound || 0)
  const outboundData = sortedData.map(d => d.outbound || 0)
  const totalData = sortedData.map(d => d.total)

  reportChartInstance.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' }
    },
    legend: {
      data: ['进港', '出港', '总量'],
      textStyle: { color: '#a0cfff' },
      top: 0
    },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '15%', containLabel: true },
    xAxis: {
      type: 'category',
      data: xAxisData,
      axisLine: { lineStyle: { color: '#335' } },
      axisLabel: { color: '#a0cfff', rotate: queryForm.dimension === 'date' ? 45 : 0 }
    },
    yAxis: [
      {
        type: 'value',
        name: '箱量',
        axisLine: { lineStyle: { color: '#335' } },
        axisLabel: { color: '#a0cfff' },
        splitLine: { lineStyle: { color: 'rgba(100, 149, 237, 0.1)' } }
      }
    ],
    series: [
      {
        name: '进港',
        type: 'bar',
        stack: '总量',
        data: inboundData,
        itemStyle: { color: '#52c41a' }
      },
      {
        name: '出港',
        type: 'bar',
        stack: '总量',
        data: outboundData,
        itemStyle: { color: '#1890ff' }
      },
      {
        name: '总量',
        type: 'line',
        data: totalData,
        itemStyle: { color: '#faad14' },
        lineStyle: { width: 2 }
      }
    ]
  })
}

const handleQuery = async () => {
  if (queryForm.startDate && queryForm.endDate && queryForm.startDate > queryForm.endDate) {
    ElMessage.warning('开始日期不能大于结束日期')
    return
  }

  loading.value = true
  queryHint.value = ''
  isRelaxedQuery.value = false
  
  try {
    const params = {
      ...queryForm,
      page: pagination.page,
      pageSize: pagination.pageSize
    }
    
    const reportRes = await getReport(params)
    reportData.value = reportRes.data
    
    const hasActiveFilters = Object.values(queryForm).some(v => v !== '' && v !== 'date')
    
    if (reportRes.totalRecords === 0 && hasActiveFilters) {
      queryHint.value = '未找到精确匹配数据，已为您展示相关数据'
      isRelaxedQuery.value = true
    } else if (reportRes.totalRecords < 10 && hasActiveFilters) {
      queryHint.value = '仅找到少量匹配数据，建议放宽条件可查看更多'
    }
    
    reportSummary.value = {
      totalRecords: reportRes.totalRecords,
      totalInbound: reportData.value.reduce((sum, d) => sum + (d.inbound || 0), 0),
      totalOutbound: reportData.value.reduce((sum, d) => sum + (d.outbound || 0), 0),
      dailyAvg: reportData.value.length > 0 ? 
        Math.round(reportRes.totalRecords / reportData.value.length) : 0
    }

    updateChart()
    loadContainerList()
  } catch (error) {
    console.error('查询失败:', error)
    ElMessage.error('查询失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

const loadContainerList = async () => {
  try {
    const res = await getContainerData({
      page: pagination.page,
      pageSize: pagination.pageSize
    })
    containerList.value = res.data
    pagination.total = res.total
  } catch (error) {
    console.error('加载箱流数据失败:', error)
  }
}

const handleReset = () => {
  queryForm.startDate = ''
  queryForm.endDate = ''
  queryForm.containerType = ''
  queryForm.status = ''
  queryForm.gateNo = ''
  queryForm.direction = ''
  queryForm.dimension = 'date'
  pagination.page = 1
  queryHint.value = ''
  isRelaxedQuery.value = false
  handleQuery()
}

const handleExport = () => {
  if (reportData.value.length === 0) {
    ElMessage.warning('暂无数据可导出')
    return
  }

  const header = ['维度', '总箱量', '进港', '出港']
  const rows = reportData.value.map(d => [d.key, d.total, d.inbound, d.outbound])
  
  let csvContent = header.join(',') + '\n'
  rows.forEach(row => {
    csvContent += row.join(',') + '\n'
  })

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `集装箱流转报表_${new Date().toISOString().split('T')[0]}.csv`
  link.click()
  
  ElMessage.success('导出成功')
}

const viewDetail = (row) => {
  currentDetail.value = row
  detailDialogVisible.value = true
}

const handleSizeChange = (size) => {
  pagination.pageSize = size
  loadContainerList()
}

const handlePageChange = (page) => {
  pagination.page = page
  loadContainerList()
}

let timeInterval = null

const handleResize = () => {
  reportChartInstance?.resize()
}

onMounted(() => {
  updateTime()
  timeInterval = setInterval(updateTime, 1000)
  initChart()
  handleQuery()
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  clearInterval(timeInterval)
  window.removeEventListener('resize', handleResize)
  reportChartInstance?.dispose()
})

watch(() => queryForm.dimension, () => {
  if (reportData.value.length > 0) {
    updateChart()
  }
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

.report-chart-container {
  width: 100%;
  height: calc(100% - 40px);
}

.query-form {
  padding: 10px 0;
}

.query-form :deep(.el-form-item__label) {
  color: #a0cfff;
}

.query-form :deep(.el-input__wrapper),
.query-form :deep(.el-select .el-input__wrapper),
.query-form :deep(.el-date-editor .el-input__wrapper) {
  background: rgba(16, 32, 58, 0.8);
  border: 1px solid rgba(100, 149, 237, 0.3);
  box-shadow: none;
}

.query-form :deep(.el-input__inner),
.query-form :deep(.el-select .el-input__inner) {
  color: #c0c8d0;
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

.main-content :deep(.el-pagination) {
  --el-pagination-color: #a0cfff;
  --el-pagination-hover-color: #4facfe;
  --el-pagination-button-color: #a0cfff;
}

.main-content :deep(.el-pagination .el-select .el-input__wrapper) {
  background: rgba(16, 32, 58, 0.8);
  border: 1px solid rgba(100, 149, 237, 0.3);
}

.main-content :deep(.el-pager li) {
  background: rgba(16, 32, 58, 0.8);
  border: 1px solid rgba(100, 149, 237, 0.3);
}

.main-content :deep(.el-pager li.is-active) {
  background: #1890ff;
  border-color: #1890ff;
}

.main-content :deep(.el-dialog) {
  background: rgba(16, 32, 58, 0.95);
  border: 1px solid rgba(100, 149, 237, 0.3);
}

.main-content :deep(.el-dialog__title) {
  color: #4facfe;
}

.main-content :deep(.el-descriptions) {
  --el-descriptions-text-color: #c0c8d0;
  --el-descriptions-label-text-color: #a0cfff;
}

.main-content :deep(.el-descriptions__table, .el-descriptions__cell) {
  border-color: rgba(100, 149, 237, 0.2);
}

.main-content :deep(.el-alert) {
  background: rgba(250, 173, 20, 0.1);
  border-color: rgba(250, 173, 20, 0.3);
  --el-alert-title-color: #faad14;
}
</style>
