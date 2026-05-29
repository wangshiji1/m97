const mockData = require('../data/mockData');
const MetricCalculator = require('../utils/metricCalculator');
const DataCleaner = require('../utils/dataCleaner');
const _ = require('lodash');
const moment = require('moment');

exports.getVolumeAnalysis = (req, res) => {
  try {
    let gateRecords = [...mockData.gateRecords];
    
    gateRecords = DataCleaner.deduplicateByKeyAndTime(
      gateRecords, 
      ['containerNo', 'direction'], 
      'timestamp', 
      600000
    );
    
    const cleanedData = DataCleaner.cleanGateRecords(gateRecords);
    const result = MetricCalculator.calculateVolume(cleanedData);
    
    res.json({
      success: true,
      data: result,
      deduplicated: gateRecords.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getStorageAnalysis = (req, res) => {
  try {
    const cleanedYardData = DataCleaner.cleanYardData(mockData.yardData);
    
    const uniqueContainers = DataCleaner.removeDuplicates(
      mockData.containerData.filter(c => c.status === '在港堆存'),
      ['containerNo']
    );
    
    const result = MetricCalculator.calculateStorage(cleanedYardData, uniqueContainers);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getEfficiencyAnalysis = (req, res) => {
  try {
    let gateRecords = [...mockData.gateRecords];
    gateRecords = DataCleaner.deduplicateByKeyAndTime(
      gateRecords, 
      ['containerNo', 'direction'], 
      'timestamp', 
      300000
    );
    
    const cleanedGateData = DataCleaner.cleanGateRecords(gateRecords);
    const result = MetricCalculator.calculateEfficiency(mockData.equipmentData, cleanedGateData);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getCongestionAnalysis = (req, res) => {
  try {
    const cleanedVehicleData = DataCleaner.removeDuplicatesByTimeWindow(
      mockData.vehicleData,
      'vehicleNo',
      60000
    );
    
    const result = MetricCalculator.calculateCongestion(cleanedVehicleData);
    
    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDashboardData = (req, res) => {
  try {
    let gateRecords = [...mockData.gateRecords];
    gateRecords = DataCleaner.deduplicateByKeyAndTime(
      gateRecords, 
      ['containerNo', 'direction'], 
      'timestamp', 
      600000
    );
    
    const cleanedGateData = DataCleaner.cleanGateRecords(gateRecords);
    const cleanedYardData = DataCleaner.cleanYardData(mockData.yardData);
    
    const uniqueContainers = DataCleaner.removeDuplicates(
      mockData.containerData.filter(c => c.status === '在港堆存'),
      ['containerNo']
    );
    
    const volume = MetricCalculator.calculateVolume(cleanedGateData);
    const storage = MetricCalculator.calculateStorage(cleanedYardData, uniqueContainers);
    const efficiency = MetricCalculator.calculateEfficiency(mockData.equipmentData, cleanedGateData);
    
    const cleanedVehicleData = DataCleaner.removeDuplicatesByTimeWindow(
      mockData.vehicleData,
      'vehicleNo',
      60000
    );
    const congestion = MetricCalculator.calculateCongestion(cleanedVehicleData);
    
    const todayIn = cleanedGateData.filter(r => {
      const today = new Date().toISOString().split('T')[0];
      return r.timestamp && r.timestamp.startsWith(today) && r.direction === '进港';
    }).length;
    
    const todayOut = cleanedGateData.filter(r => {
      const today = new Date().toISOString().split('T')[0];
      return r.timestamp && r.timestamp.startsWith(today) && r.direction === '出港';
    }).length;

    res.json({
      success: true,
      data: {
        summary: {
          todayIn,
          todayOut,
          totalInYard: storage.usedSlots,
          utilizationRate: storage.utilizationRate,
          avgEfficiency: efficiency.avgEfficiency,
          waitingVehicles: congestion.waitingVehicles,
          avgWaitingTime: congestion.avgWaitingTime,
          volumeTrend: volume.trend
        },
        volume,
        storage,
        efficiency,
        congestion
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getYardHeatmap = (req, res) => {
  try {
    const cleanedYardData = DataCleaner.cleanYardData(mockData.yardData);
    const heatmapData = MetricCalculator.generateHeatmapData(cleanedYardData);
    
    res.json({
      success: true,
      data: heatmapData
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMultiDimensionReport = (req, res) => {
  try {
    const { 
      startDate, 
      endDate, 
      containerType, 
      status,
      gateNo,
      direction,
      dimension = 'date' 
    } = req.query;
    
    let gateRecords = [...mockData.gateRecords];
    gateRecords = DataCleaner.deduplicateByKeyAndTime(
      gateRecords, 
      ['containerNo', 'direction'], 
      'timestamp', 
      300000
    );
    
    const cleanedGateData = DataCleaner.cleanGateRecords(gateRecords);
    
    const filters = {};
    
    if (startDate) {
      filters.timestamp = { min: startDate };
    }
    if (endDate) {
      filters.timestamp = { ...filters.timestamp, max: endDate + ' 23:59:59' };
    }
    if (containerType) {
      filters.containerType = { contains: containerType };
    }
    if (status) {
      filters.status = status;
    }
    if (gateNo) {
      filters.gateNo = { contains: gateNo };
    }
    if (direction) {
      filters.direction = direction;
    }
    
    let filteredData = DataCleaner.flexibleFilter(cleanedGateData, filters);
    
    if (filteredData.length === 0) {
      const relaxedFilters = {};
      if (containerType) relaxedFilters.containerType = containerType;
      if (direction) relaxedFilters.direction = direction;
      
      const relaxedData = DataCleaner.flexibleFilter(cleanedGateData, relaxedFilters);
      
      if (relaxedData.length > 0) {
        filteredData = relaxedData;
      } else if (cleanedGateData.length > 0) {
        filteredData = cleanedGateData.slice(0, 100);
      }
    }
    
    let reportData;
    
    switch (dimension) {
      case 'date':
        const byDate = _.groupBy(filteredData, r => moment(r.timestamp).format('YYYY-MM-DD'));
        reportData = Object.entries(byDate).map(([key, records]) => ({
          key,
          total: records.length,
          inbound: records.filter(r => r.direction === '进港').length,
          outbound: records.filter(r => r.direction === '出港').length,
          avgWeight: records.reduce((sum, r) => sum + (r.weight || 0), 0) / records.length
        }));
        break;
      case 'type':
        const byType = _.groupBy(filteredData, 'containerType');
        reportData = Object.entries(byType).map(([key, records]) => ({
          key,
          total: records.length,
          inbound: records.filter(r => r.direction === '进港').length,
          outbound: records.filter(r => r.direction === '出港').length,
          percentage: filteredData.length > 0 ? 
            ((records.length / filteredData.length) * 100).toFixed(1) : '0.0'
        }));
        break;
      case 'gate':
        const byGate = _.groupBy(filteredData, 'gateNo');
        reportData = Object.entries(byGate).map(([key, records]) => ({
          key,
          total: records.length,
          inbound: records.filter(r => r.direction === '进港').length,
          outbound: records.filter(r => r.direction === '出港').length,
          processingRate: records.length / 24
        }));
        break;
      case 'status':
        const byStatus = _.groupBy(filteredData, 'status');
        reportData = Object.entries(byStatus).map(([key, records]) => ({
          key,
          total: records.length,
          inbound: records.filter(r => r.direction === '进港').length,
          outbound: records.filter(r => r.direction === '出港').length,
          percentage: filteredData.length > 0 ? 
            ((records.length / filteredData.length) * 100).toFixed(1) : '0.0'
        }));
        break;
      default:
        reportData = filteredData;
    }
    
    const hasData = reportData.length > 0 && filteredData.length > 0;
    
    res.json({
      success: true,
      data: reportData.sort((a, b) => b.total - a.total),
      totalRecords: filteredData.length,
      hasData,
      filters: Object.keys(filters).length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
