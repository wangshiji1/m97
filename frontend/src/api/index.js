import axios from 'axios'

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
})

request.interceptors.response.use(
  response => response.data,
  error => Promise.reject(error)
)

export const getDashboardData = () => request.get('/analysis/dashboard')
export const getVolumeAnalysis = () => request.get('/analysis/volume')
export const getStorageAnalysis = () => request.get('/analysis/storage')
export const getEfficiencyAnalysis = () => request.get('/analysis/efficiency')
export const getCongestionAnalysis = () => request.get('/analysis/congestion')
export const getYardHeatmap = () => request.get('/analysis/yard-heatmap')
export const getReport = (params) => request.get('/analysis/report', { params })
export const getGateData = (params) => request.get('/data/gate', { params })
export const getYardData = (params) => request.get('/data/yard', { params })
export const getEquipmentData = (params) => request.get('/data/equipment', { params })
export const getVehicleData = (params) => request.get('/data/vehicle', { params })
export const getContainerData = (params) => request.get('/data/containers', { params })

export const getPrediction = (params) => request.get('/intelligence/prediction', { params })
export const getYardOptimization = () => request.get('/intelligence/yard-optimization')
export const getDailyReport = (params) => request.get('/intelligence/daily-report', { params })
export const getReportHistory = (params) => request.get('/intelligence/report-history', { params })
export const pushReport = (data) => request.post('/intelligence/push-report', data)

export default request
