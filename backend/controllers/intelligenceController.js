const mockData = require('../data/mockData');
const VolumePredictor = require('../utils/volumePredictor');
const YardOptimizer = require('../utils/yardOptimizer');
const DailyReportGenerator = require('../utils/dailyReportGenerator');
const MetricCalculator = require('../utils/metricCalculator');
const DataCleaner = require('../utils/dataCleaner');

exports.getPrediction = (req, res) => {
  try {
    const { days = 7 } = req.query;
    
    let gateRecords = [...mockData.gateRecords];
    gateRecords = DataCleaner.deduplicateByKeyAndTime(gateRecords, ['containerNo', 'direction'], 'timestamp', 600000);
    const cleanedData = DataCleaner.cleanGateRecords(gateRecords);
    
    const volume = MetricCalculator.calculateVolume(cleanedData);
    
    const prediction = VolumePredictor.predict(volume.daily, parseInt(days));
    const resourceSuggestions = VolumePredictor.generateResourceSuggestion(prediction);
    
    res.json({
      success: true,
      data: {
        ...prediction,
        resourceSuggestions,
        historicalDays: volume.daily.length,
        forecastDays: parseInt(days)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getYardOptimization = (req, res) => {
  try {
    const cleanedYardData = DataCleaner.cleanYardData(mockData.yardData);
    const uniqueContainers = DataCleaner.removeDuplicates(
      mockData.containerData.filter(c => c.status === '在港堆存'),
      ['containerNo']
    );
    
    const suggestions = YardOptimizer.generateOptimizationSuggestions(cleanedYardData, uniqueContainers);
    const analysis = YardOptimizer.analyzeUtilization(cleanedYardData);
    const congestionRisk = YardOptimizer.calculateCongestionRisk(mockData.vehicleData, cleanedYardData);
    
    let gateRecords = [...mockData.gateRecords];
    gateRecords = DataCleaner.deduplicateByKeyAndTime(gateRecords, ['containerNo', 'direction'], 'timestamp', 600000);
    const cleanedGateData = DataCleaner.cleanGateRecords(gateRecords);
    const volume = MetricCalculator.calculateVolume(cleanedGateData);
    
    const avgInbound = volume.daily.length > 0 ? _.meanBy(volume.daily.slice(-7), 'inbound') : 0;
    const avgOutbound = volume.daily.length > 0 ? _.meanBy(volume.daily.slice(-7), 'outbound') : 0;
    
    const slotPlan = YardOptimizer.generateSlotPlan(
      cleanedYardData,
      Math.round(avgInbound),
      Math.round(avgOutbound)
    );
    
    res.json({
      success: true,
      data: {
        suggestions,
        analysis,
        congestionRisk,
        slotPlan
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const _ = require('lodash');

exports.getDailyReport = (req, res) => {
  try {
    const { date, format = 'json' } = req.query;
    
    let gateRecords = [...mockData.gateRecords];
    gateRecords = DataCleaner.deduplicateByKeyAndTime(gateRecords, ['containerNo', 'direction'], 'timestamp', 600000);
    const cleanedGateData = DataCleaner.cleanGateRecords(gateRecords);
    const cleanedYardData = DataCleaner.cleanYardData(mockData.yardData);
    const uniqueContainers = DataCleaner.removeDuplicates(
      mockData.containerData.filter(c => c.status === '在港堆存'),
      ['containerNo']
    );
    
    const volume = MetricCalculator.calculateVolume(cleanedGateData);
    const storage = MetricCalculator.calculateStorage(cleanedYardData, uniqueContainers);
    const efficiency = MetricCalculator.calculateEfficiency(mockData.equipmentData, cleanedGateData);
    const cleanedVehicleData = DataCleaner.removeDuplicatesByTimeWindow(mockData.vehicleData, 'vehicleNo', 60000);
    const congestion = MetricCalculator.calculateCongestion(cleanedVehicleData);
    
    let prediction = null;
    let optimization = null;
    
    try {
      const predictionResult = VolumePredictor.predict(volume.daily, 7);
      prediction = {
        forecast: predictionResult.forecast,
        trend: predictionResult.trend,
        seasonality: predictionResult.seasonality
      };
    } catch (e) { }
    
    try {
      optimization = YardOptimizer.generateOptimizationSuggestions(cleanedYardData, uniqueContainers);
    } catch (e) { }
    
    const report = DailyReportGenerator.generateReport({
      volume, storage, efficiency, congestion, prediction, optimization
    });
    
    if (format === 'html') {
      const html = DailyReportGenerator.generateHTMLReport(report);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } else {
      res.json({
        success: true,
        data: report
      });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getReportHistory = (req, res) => {
  try {
    const { page = 1, pageSize = 10 } = req.query;
    
    const reports = [];
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      
      reports.push({
        id: `RPT${String(i + 1).padStart(4, '0')}`,
        date: dateStr,
        title: `港口运营日报 - ${dateStr}`,
        status: i === 0 ? '待推送' : '已推送',
        alertCount: Math.floor(Math.random() * 5),
        overallStatus: ['良好', '一般', '需关注'][Math.floor(Math.random() * 3)],
        generatedAt: `${dateStr} 18:00:00`
      });
    }
    
    const start = (page - 1) * pageSize;
    const paginated = reports.slice(start, start + parseInt(pageSize));
    
    res.json({
      success: true,
      data: paginated,
      total: reports.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.pushReport = (req, res) => {
  try {
    const { date, channels = ['email'] } = req.body;
    const targetDate = date || new Date().toISOString().split('T')[0];
    
    res.json({
      success: true,
      data: {
        date: targetDate,
        channels,
        status: '推送中',
        message: `日报 ${targetDate} 已提交推送任务，推送渠道：${channels.join('、')}`,
        estimatedTime: '约1分钟'
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
