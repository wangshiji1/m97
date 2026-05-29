const _ = require('lodash');
const moment = require('moment');

class MetricCalculator {
  static calculateVolume(gateRecords) {
    const byDate = _.groupBy(gateRecords, r => moment(r.timestamp).format('YYYY-MM-DD'));
    
    const dailyVolume = Object.entries(byDate).map(([date, records]) => ({
      date,
      total: records.length,
      inbound: records.filter(r => r.direction === '进港').length,
      outbound: records.filter(r => r.direction === '出港').length
    }));

    const byType = _.groupBy(gateRecords, 'containerType');
    const typeVolume = Object.entries(byType).map(([type, records]) => ({
      type,
      count: records.length,
      percentage: ((records.length / gateRecords.length) * 100).toFixed(1)
    }));

    return {
      total: gateRecords.length,
      daily: dailyVolume.sort((a, b) => a.date.localeCompare(b.date)),
      byType: typeVolume,
      trend: this.calculateTrend(dailyVolume)
    };
  }

  static calculateStorage(yardData, containerData) {
    const inYard = yardData.filter(y => y.isOccupied);
    const totalSlots = yardData.length;
    const utilizationRate = ((inYard.length / totalSlots) * 100).toFixed(1);

    const byBlock = _.groupBy(inYard, 'block');
    const blockUtilization = Object.entries(byBlock).map(([block, slots]) => ({
      block,
      used: slots.length,
      total: yardData.filter(y => y.block === block).length,
      rate: ((slots.length / yardData.filter(y => y.block === block).length) * 100).toFixed(1)
    }));

    const inStorage = containerData.filter(c => c.status === '在港堆存');
    const storageDays = inStorage.map(c => c.storageDays);
    const avgStorageDays = storageDays.length > 0 ? 
      (storageDays.reduce((a, b) => a + b, 0) / storageDays.length).toFixed(1) : 0;

    const durationDistribution = {
      '1天内': inStorage.filter(c => c.storageDays <= 1).length,
      '1-3天': inStorage.filter(c => c.storageDays > 1 && c.storageDays <= 3).length,
      '3-7天': inStorage.filter(c => c.storageDays > 3 && c.storageDays <= 7).length,
      '7-15天': inStorage.filter(c => c.storageDays > 7 && c.storageDays <= 15).length,
      '15天以上': inStorage.filter(c => c.storageDays > 15).length
    };

    return {
      totalSlots,
      usedSlots: inYard.length,
      utilizationRate,
      byBlock: blockUtilization,
      avgStorageDays,
      durationDistribution,
      peakStorage: Math.floor(inYard.length * 1.2)
    };
  }

  static calculateEfficiency(equipmentData, gateRecords) {
    const runningEquipment = equipmentData.filter(e => e.status === '运行中');
    const avgEfficiency = runningEquipment.length > 0 ?
      (runningEquipment.reduce((sum, e) => sum + e.efficiency, 0) / runningEquipment.length).toFixed(1) : 0;

    const todayTotalOps = equipmentData.reduce((sum, e) => sum + e.todayOperations, 0);
    const totalWorkingHours = equipmentData.reduce((sum, e) => sum + e.todayWorkingHours, 0);
    const opsPerHour = totalWorkingHours > 0 ? (todayTotalOps / totalWorkingHours).toFixed(1) : 0;

    const byType = _.groupBy(equipmentData, 'type');
    const typeEfficiency = Object.entries(byType).map(([type, equipments]) => ({
      type,
      count: equipments.length,
      running: equipments.filter(e => e.status === '运行中').length,
      avgEfficiency: (equipments.reduce((sum, e) => sum + e.efficiency, 0) / equipments.length).toFixed(1)
    }));

    const gateProcessingTime = this.calculateGateEfficiency(gateRecords);

    return {
      equipmentUtilization: ((runningEquipment.length / equipmentData.length) * 100).toFixed(1),
      avgEfficiency,
      todayTotalOps,
      opsPerHour,
      byType: typeEfficiency,
      gateProcessingTime,
      targetEfficiency: 35
    };
  }

  static calculateGateEfficiency(gateRecords) {
    const byHour = _.groupBy(gateRecords, r => moment(r.timestamp).hour());
    const hourlyThroughput = Object.entries(byHour).map(([hour, records]) => ({
      hour: parseInt(hour),
      count: records.length
    })).sort((a, b) => a.hour - b.hour);

    return {
      avgPerHour: (gateRecords.length / 24).toFixed(1),
      peakHour: hourlyThroughput.length > 0 ? 
        hourlyThroughput.reduce((max, curr) => curr.count > max.count ? curr : max).hour : 0,
      hourlyThroughput
    };
  }

  static calculateCongestion(vehicleData) {
    const waitingVehicles = vehicleData.filter(v => v.status === '等待中');
    const avgWaitingTime = waitingVehicles.length > 0 ?
      (waitingVehicles.reduce((sum, v) => sum + v.waitingTime, 0) / waitingVehicles.length).toFixed(1) : 0;

    const byLocation = _.groupBy(waitingVehicles, 'location');
    const congestionPoints = Object.entries(byLocation).map(([location, vehicles]) => ({
      location,
      count: vehicles.length,
      avgWait: (vehicles.reduce((sum, v) => sum + v.waitingTime, 0) / vehicles.length).toFixed(1),
      level: this.getCongestionLevel(vehicles.length)
    })).sort((a, b) => b.count - a.count);

    return {
      totalVehicles: vehicleData.length,
      waitingVehicles: waitingVehicles.length,
      avgWaitingTime,
      congestionPoints,
      congestionIndex: this.calculateCongestionIndex(waitingVehicles.length, vehicleData.length)
    };
  }

  static getCongestionLevel(count) {
    if (count < 3) return '畅通';
    if (count < 8) return '轻度拥堵';
    if (count < 15) return '中度拥堵';
    return '严重拥堵';
  }

  static calculateCongestionIndex(waiting, total) {
    if (total === 0) return 0;
    const ratio = waiting / total;
    if (ratio < 0.1) return '畅通';
    if (ratio < 0.25) return '正常';
    if (ratio < 0.4) return '轻度拥堵';
    return '拥堵';
  }

  static calculateTrend(dailyData) {
    if (dailyData.length < 2) return 0;
    const recent = dailyData.slice(-7);
    const previous = dailyData.slice(-14, -7);
    
    if (previous.length === 0) return 0;
    
    const recentAvg = recent.reduce((sum, d) => sum + d.total, 0) / recent.length;
    const prevAvg = previous.reduce((sum, d) => sum + d.total, 0) / previous.length;
    
    return prevAvg > 0 ? (((recentAvg - prevAvg) / prevAvg) * 100).toFixed(1) : 0;
  }

  static generateHeatmapData(yardData) {
    const blocks = ['A', 'B', 'C', 'D', 'E', 'F'];
    const heatmapData = [];

    blocks.forEach(block => {
      for (let bay = 1; bay <= 10; bay++) {
        const position = `${block}${String(bay).padStart(2, '0')}`;
        const slots = yardData.filter(y => y.block === block && y.bay === bay);
        const occupied = slots.filter(s => s.isOccupied).length;
        const rate = slots.length > 0 ? (occupied / slots.length) : 0;
        
        heatmapData.push({
          position,
          block,
          bay,
          total: slots.length,
          occupied,
          utilizationRate: (rate * 100).toFixed(1),
          value: rate
        });
      }
    });

    return heatmapData;
  }
}

module.exports = MetricCalculator;
