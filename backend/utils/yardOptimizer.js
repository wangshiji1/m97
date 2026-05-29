const _ = require('lodash');
const moment = require('moment');

class YardOptimizer {
  static analyzeUtilization(yardData) {
    const blocks = _.groupBy(yardData, 'block');
    const analysis = {};
    
    Object.entries(blocks).forEach(([block, slots]) => {
      const occupied = slots.filter(s => s.isOccupied);
      const total = slots.length;
      const rate = total > 0 ? (occupied.length / total) : 0;
      
      const tiers = _.groupBy(slots, 'tier');
      const tierDistribution = {};
      Object.entries(tiers).forEach(([tier, tierSlots]) => {
        const tierOccupied = tierSlots.filter(s => s.isOccupied).length;
        tierDistribution[tier] = {
          total: tierSlots.length,
          occupied: tierOccupied,
          rate: tierSlots.length > 0 ? (tierOccupied / tierSlots.length) : 0
        };
      });
      
      const containerTypes = {};
      occupied.forEach(s => {
        const type = s.containerType || '未知';
        containerTypes[type] = (containerTypes[type] || 0) + 1;
      });
      
      const storageDurations = occupied
        .filter(s => s.arrivalTime)
        .map(s => moment().diff(moment(s.arrivalTime), 'days'));
      
      analysis[block] = {
        total,
        occupied: occupied.length,
        rate: parseFloat((rate * 100).toFixed(1)),
        tierDistribution,
        containerTypes,
        avgStorageDays: storageDurations.length > 0 ? 
          parseFloat(_.mean(storageDurations).toFixed(1)) : 0,
        maxStorageDays: storageDurations.length > 0 ? _.max(storageDurations) : 0,
        longStayCount: storageDurations.filter(d => d > 7).length
      };
    });
    
    return analysis;
  }

  static generateOptimizationSuggestions(yardData, containerData) {
    const analysis = this.analyzeUtilization(yardData);
    const suggestions = [];
    
    const blockRates = Object.entries(analysis).map(([block, info]) => ({
      block,
      rate: info.rate,
      occupied: info.occupied,
      total: info.total
    }));
    
    const overUtilized = blockRates.filter(b => b.rate > 85);
    const underUtilized = blockRates.filter(b => b.rate < 40);
    const balanced = blockRates.filter(b => b.rate >= 40 && b.rate <= 85);
    
    if (overUtilized.length > 0 && underUtilized.length > 0) {
      const transfers = [];
      overUtilized.forEach(over => {
        underUtilized.forEach(under => {
          const transferCount = Math.floor((over.rate - 75) / 100 * over.total);
          if (transferCount > 0) {
            transfers.push({
              from: over.block,
              to: under.block,
              count: transferCount,
              reason: `${over.block}区利用率${over.rate}%过高，转移至${under.block}区(${under.rate}%)`
            });
          }
        });
      });
      
      suggestions.push({
        type: '货位均衡',
        level: '重要',
        title: '堆场货位分布不均，建议进行箱位转移',
        detail: `${overUtilized.map(b => b.block + '区(' + b.rate + '%)').join('、')}利用率过高，${underUtilized.map(b => b.block + '区(' + b.rate + '%)').join('、')}利用率偏低。`,
        transfers,
        expectedBenefit: `均衡后整体利用率波动可降低${parseFloat((_.stdDeviation(blockRates.map(b => b.rate)) * 0.6 || 5)).toFixed(1)}%`
      });
    }
    
    Object.entries(analysis).forEach(([block, info]) => {
      if (info.longStayCount > 0) {
        suggestions.push({
          type: '长期堆存',
          level: '重要',
          title: `${block}区有${info.longStayCount}箱超7天未出港，建议优先调度`,
          detail: `最长堆存${info.maxStorageDays}天，平均${info.avgStorageDays}天。长期堆存占用货位资源，影响堆场周转率。`,
          actions: [
            '优先安排长期堆存箱出港装船',
            '联系货主确认提箱计划',
            '将长期堆存箱转移至偏远货位'
          ],
          block,
          expectedBenefit: `可释放约${info.longStayCount}个货位`
        });
      }
    });
    
    Object.entries(analysis).forEach(([block, info]) => {
      const types = Object.entries(info.containerTypes);
      if (types.length > 1) {
        const dominant = types.reduce((a, b) => a[1] > b[1] ? a : b);
        const mixed = types.filter(([type]) => type !== dominant[0]);
        
        if (mixed.length > 0 && dominant[1] / info.occupied > 0.5) {
          suggestions.push({
            type: '箱型混放',
            level: '普通',
            title: `${block}区箱型混放，建议按箱型分区堆存`,
            detail: `主要箱型${dominant[0]}占${((dominant[1] / info.occupied) * 100).toFixed(0)}%，混放${mixed.map(([t, c]) => `${t}(${c}箱)`).join('、')}。`,
            actions: [
              `${block}区专用于${dominant[0]}箱型`,
              `将${mixed.map(([t]) => t).join('、')}箱转移至其他区域`
            ],
            block,
            expectedBenefit: '提高装卸效率15-20%'
          });
        }
      }
    });
    
    Object.entries(analysis).forEach(([block, info]) => {
      const tierEntries = Object.entries(info.tierDistribution);
      const highTiers = tierEntries.filter(([tier, dist]) => parseInt(tier) >= 3 && dist.rate > 0.8);
      
      if (highTiers.length > 0) {
        suggestions.push({
          type: '层高优化',
          level: '普通',
          title: `${block}区高层堆存密集，建议优化翻箱率`,
          detail: `第${highTiers.map(([t]) => t).join('、')}层利用率过高，翻箱取箱效率低。`,
          actions: [
            '即将出港箱优先放置底层',
            '长期堆存箱优先放置高层',
            '调整堆存策略减少翻箱次数'
          ],
          block,
          expectedBenefit: '预计降低翻箱率20%'
        });
      }
    });
    
    const totalSlots = yardData.length;
    const totalOccupied = yardData.filter(y => y.isOccupied).length;
    const overallRate = totalSlots > 0 ? (totalOccupied / totalSlots * 100) : 0;
    
    if (overallRate > 80) {
      suggestions.push({
        type: '容量预警',
        level: '紧急',
        title: `堆场整体利用率${overallRate.toFixed(1)}%，接近饱和`,
        detail: `总箱位${totalSlots}，已用${totalOccupied}。若继续按当前速率入库，预计${Math.ceil((90 - overallRate) / 2)}天内达到饱和。`,
        actions: [
          '启动疏港方案，加快出港速度',
          '暂停非紧急入库请求',
          '启用备用堆场'
        ],
        expectedBenefit: '避免堆场堵死，保障运营连续性'
      });
    }
    
    return suggestions;
  }

  static calculateCongestionRisk(vehicleData, yardData) {
    const waitingVehicles = vehicleData.filter(v => v.status === '等待中');
    const byLocation = _.groupBy(waitingVehicles, 'location');
    
    const yardOccupancy = yardData.filter(y => y.isOccupied).length / yardData.length;
    
    const congestionRisk = {};
    Object.entries(byLocation).forEach(([location, vehicles]) => {
      const avgWait = _.meanBy(vehicles, 'waitingTime');
      let riskLevel;
      if (avgWait > 30 || vehicles.length > 10) riskLevel = '高';
      else if (avgWait > 15 || vehicles.length > 5) riskLevel = '中';
      else riskLevel = '低';
      
      congestionRisk[location] = {
        waitingCount: vehicles.length,
        avgWaitTime: parseFloat(avgWait.toFixed(1)),
        riskLevel,
        suggestion: riskLevel === '高' ? '建议增开作业通道' : 
                    riskLevel === '中' ? '建议优化作业调度' : '运行正常'
      };
    });
    
    let overallRisk = '低';
    const highRiskCount = Object.values(congestionRisk).filter(r => r.riskLevel === '高').length;
    if (highRiskCount >= 2 || yardOccupancy > 0.85) overallRisk = '高';
    else if (highRiskCount >= 1 || yardOccupancy > 0.7) overallRisk = '中';
    
    return {
      overallRisk,
      yardOccupancyRate: parseFloat((yardOccupancy * 100).toFixed(1)),
      locations: congestionRisk,
      recommendation: overallRisk === '高' ? 
        '港口拥堵风险较高，建议立即启动疏港方案' :
        overallRisk === '中' ? 
        '存在局部拥堵，建议优化作业调度' :
        '港口运行顺畅，维持当前调度'
    };
  }

  static generateSlotPlan(yardData, forecastInbound, forecastOutbound) {
    const totalSlots = yardData.length;
    const occupied = yardData.filter(y => y.isOccupied).length;
    const available = totalSlots - occupied;
    
    const netChange = forecastInbound - forecastOutbound;
    const requiredSlots = Math.max(0, occupied + netChange);
    const surplus = available - netChange;
    
    const blocks = _.groupBy(yardData, 'block');
    const blockPlan = {};
    
    Object.entries(blocks).forEach(([block, slots]) => {
      const blockOccupied = slots.filter(s => s.isOccupied).length;
      const blockAvailable = slots.length - blockOccupied;
      const suggestedAllocation = Math.ceil(blockAvailable * 0.3);
      
      blockPlan[block] = {
        total: slots.length,
        occupied: blockOccupied,
        available: blockAvailable,
        suggestedAllocation,
        priority: blockOccupied / slots.length < 0.5 ? '优先分配' : '限制分配'
      };
    });
    
    return {
      current: { totalSlots, occupied, available },
      forecast: { inbound: forecastInbound, outbound: forecastOutbound, netChange },
      assessment: surplus >= 0 ? 
        `预计可容纳，剩余${surplus}个货位` : 
        `预计不足${Math.abs(surplus)}个货位，需启用备用堆场`,
      canAccommodate: surplus >= 0,
      blockPlan
    };
  }
}

module.exports = YardOptimizer;
