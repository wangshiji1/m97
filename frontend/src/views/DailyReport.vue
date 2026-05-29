<template>
  <div class="dashboard">
    <div class="dashboard-header">
      <div class="dashboard-title">集装箱流转分析平台 - 运营日报</div>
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
            <el-col :span="24">
              <div class="chart-card" style="padding:20px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
                  <div>
                    <h2 style="color:#4facfe;margin:0">{{ report.title || '港口运营日报' }}</h2>
                    <p style="color:#8c9eb5;margin:5px 0 0">生成时间：{{ report.generatedAt || '-' }}</p>
                  </div>
                  <div style="display:flex;gap:10px">
                    <el-button type="primary" @click="generateReport" :loading="loading">
                      <el-icon><Refresh /></el-icon> 生成日报
                    </el-button>
                    <el-button type="success" @click="pushReportHandler">
                      <el-icon><Promotion /></el-icon> 推送日报
                    </el-button>
                    <el-button @click="viewHTML">
                      <el-icon><View /></el-icon> 预览HTML
                    </el-button>
                  </div>
                </div>

                <div v-if="report.summary" style="margin-bottom:20px">
                  <el-alert
                    :title="`运营状态：${report.summary.overallStatus} | ${report.summary.text}`"
                    :type="report.summary.overallStatus === '良好' ? 'success' : report.summary.overallStatus === '一般' ? 'warning' : 'error'"
                    :closable="false"
                    show-icon
                  />
                </div>

                <div v-if="report.alerts && report.alerts.length" style="margin-bottom:20px">
                  <h3 style="color:#faad14;border-left:3px solid #faad14;padding-left:10px">预警事项（{{ report.alerts.length }}条）</h3>
                  <el-table :data="report.alerts" size="small" :header-cell-style="thStyle" :cell-style="tdStyle" style="margin-top:10px">
                    <el-table-column prop="level" label="级别" width="80">
                      <template #default="{ row }">
                        <el-tag :type="row.level === '紧急' ? 'danger' : row.level === '重要' ? 'warning' : 'info'" size="small">{{ row.level }}</el-tag>
                      </template>
                    </el-table-column>
                    <el-table-column prop="message" label="预警内容" />
                  </el-table>
                </div>

                <div v-if="report.sections" style="margin-bottom:20px">
                  <h3 style="color:#4facfe;border-left:3px solid #1890ff;padding-left:10px">核心指标</h3>
                  <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:10px">
                    <div v-for="m in (report.sections.overview?.keyMetrics || [])" :key="m.label" class="metric-card">
                      <div class="metric-label">{{ m.label }}</div>
                      <div class="metric-value">{{ m.value }}<span class="metric-unit">{{ m.unit }}</span></div>
                    </div>
                  </div>
                </div>

                <div v-if="report.sections?.volumeDetail" style="margin-bottom:20px">
                  <h3 style="color:#4facfe;border-left:3px solid #1890ff;padding-left:10px">箱量概况</h3>
                  <p style="color:#c0c8d0;line-height:1.8">{{ report.sections.volumeDetail.trendDescription }}，日均{{ report.sections.volumeDetail.avgDaily }}箱，峰值{{ report.sections.volumeDetail.peakDay?.date }} {{ report.sections.volumeDetail.peakDay?.count }}箱。</p>
                </div>

                <div v-if="report.sections?.storageDetail" style="margin-bottom:20px">
                  <h3 style="color:#4facfe;border-left:3px solid #1890ff;padding-left:10px">堆场概况</h3>
                  <p style="color:#c0c8d0;line-height:1.8">{{ report.sections.storageDetail.riskAssessment }}，平均堆存{{ report.sections.storageDetail.avgStorageDays }}天。</p>
                </div>

                <div v-if="report.sections?.predictionSection" style="margin-bottom:20px">
                  <h3 style="color:#4facfe;border-left:3px solid #1890ff;padding-left:10px">预测展望</h3>
                  <p style="color:#c0c8d0;line-height:1.8">未来趋势：{{ report.sections.predictionSection.trendDirection }}，7天日均预测{{ report.sections.predictionSection.avgPredicted }}箱。</p>
                </div>
              </div>
            </el-col>
          </el-row>

          <el-row :gutter="16" style="margin-top:16px">
            <el-col :span="24">
              <div class="chart-card">
                <div class="chart-title">日报历史</div>
                <el-table :data="reportHistory" size="small" :header-cell-style="thStyle" :cell-style="tdStyle">
                  <el-table-column prop="id" label="编号" width="100" />
                  <el-table-column prop="date" label="日期" width="120" />
                  <el-table-column prop="title" label="标题" />
                  <el-table-column prop="overallStatus" label="状态" width="100">
                    <template #default="{ row }">
                      <el-tag :type="row.overallStatus === '良好' ? 'success' : row.overallStatus === '一般' ? 'warning' : 'danger'" size="small">{{ row.overallStatus }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column prop="alertCount" label="预警" width="80" />
                  <el-table-column prop="status" label="推送" width="80">
                    <template #default="{ row }">
                      <el-tag :type="row.status === '已推送' ? 'success' : 'warning'" size="small">{{ row.status }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column prop="generatedAt" label="生成时间" width="160" />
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
import { getDailyReport, getReportHistory, pushReport } from '@/api'
import { ElMessage } from 'element-plus'

const activeMenu = ref('/daily-report')
const currentTime = ref('')
const loading = ref(false)
const report = ref({})
const reportHistory = ref([])
const thStyle = { background: 'rgba(24,144,255,0.1)', color: '#a0cfff' }
const tdStyle = { background: 'transparent', color: '#c0c8d0' }

const updateTime = () => { currentTime.value = new Date().toLocaleString('zh-CN') }

const generateReport = async () => {
  loading.value = true
  try {
    const res = await getDailyReport()
    report.value = res.data
    ElMessage.success('日报生成成功')
  } catch (e) {
    ElMessage.error('日报生成失败')
  } finally {
    loading.value = false
  }
}

const pushReportHandler = async () => {
  try {
    const res = await pushReport({ channels: ['email', 'webhook'] })
    ElMessage.success(res.data.message)
  } catch (e) {
    ElMessage.error('推送失败')
  }
}

const viewHTML = () => {
  window.open('/api/intelligence/daily-report?format=html', '_blank')
}

const loadHistory = async () => {
  try {
    const res = await getReportHistory({ pageSize: 15 })
    reportHistory.value = res.data
  } catch (e) { console.error(e) }
}

let timer = null
onMounted(() => { updateTime(); timer = setInterval(updateTime, 1000); generateReport(); loadHistory(); })
onUnmounted(() => { clearInterval(timer) })
</script>

<style scoped>
.dashboard { min-height: 100vh; }
.main-layout { height: calc(100vh - 65px); }
.main-layout :deep(.el-container) { height: 100%; }
.main-layout :deep(.el-aside) { height: 100%; overflow-y: auto; }
.main-content { height: 100%; overflow-y: auto; }
.metric-card { background: rgba(24,144,255,0.08); border: 1px solid rgba(100,149,237,0.2); border-radius: 8px; padding: 15px 20px; min-width: 140px; text-align: center; }
.metric-label { color: #8c9eb5; font-size: 13px; margin-bottom: 6px; }
.metric-value { color: #4facfe; font-size: 28px; font-weight: bold; }
.metric-unit { color: #8c9eb5; font-size: 13px; margin-left: 2px; }
.main-content :deep(.el-table) { background: transparent; }
.main-content :deep(.el-table th) { background: rgba(24,144,255,0.1) !important; }
.main-content :deep(.el-table tr) { background: transparent !important; }
.main-content :deep(.el-table td) { border-bottom: 1px solid rgba(100,149,237,0.1); }
.main-content :deep(.el-alert) { background: rgba(24,144,255,0.1) !important; border-color: rgba(100,149,237,0.3) !important; }
</style>
