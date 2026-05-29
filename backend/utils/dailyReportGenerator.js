const _ = require('lodash');
const moment = require('moment');

class DailyReportGenerator {
  static generateReport(data) {
    const { volume, storage, efficiency, congestion, prediction, optimization } = data;
    const reportDate = moment().format('YYYY年MM月DD日');
    
    return {
      title: `港口运营日报 - ${reportDate}`,
      date: moment().format('YYYY-MM-DD'),
      generatedAt: moment().format('YYYY-MM-DD HH:mm:ss'),
      sections: {
        overview: this.generateOverview(volume, storage, efficiency, congestion),
        volumeDetail: this.generateVolumeSection(volume),
        storageDetail: this.generateStorageSection(storage),
        efficiencyDetail: this.generateEfficiencySection(efficiency),
        congestionDetail: this.generateCongestionSection(congestion),
        predictionSection: prediction ? this.generatePredictionSection(prediction) : null,
        optimizationSection: optimization ? this.generateOptimizationSection(optimization) : null
      },
      alerts: this.generateAlerts(volume, storage, efficiency, congestion),
      summary: this.generateSummary(volume, storage, efficiency, congestion)
    };
  }

  static generateOverview(volume, storage, efficiency, congestion) {
    return {
      totalVolume: volume.total,
      utilizationRate: storage.utilizationRate,
      avgEfficiency: efficiency.avgEfficiency,
      congestionIndex: congestion.congestionIndex,
      keyMetrics: [
        { label: '今日进港', value: volume.daily.length > 0 ? volume.daily[volume.daily.length - 1].inbound : 0, unit: '箱' },
        { label: '今日出港', value: volume.daily.length > 0 ? volume.daily[volume.daily.length - 1].outbound : 0, unit: '箱' },
        { label: '堆场利用率', value: storage.utilizationRate, unit: '%' },
        { label: '平均装卸效率', value: efficiency.avgEfficiency, unit: '箱/小时' },
        { label: '等待车辆', value: congestion.waitingVehicles, unit: '辆' },
        { label: '平均等待时间', value: congestion.avgWaitingTime, unit: '分钟' }
      ]
    };
  }

  static generateVolumeSection(volume) {
    const recent7 = volume.daily.slice(-7);
    const avgDaily = recent7.length > 0 ? _.meanBy(recent7, 'total') : 0;
    const maxDay = recent7.length > 0 ? _.maxBy(recent7, 'total') : null;
    const minDay = recent7.length > 0 ? _.minBy(recent7, 'total') : null;
    
    return {
      total: volume.total,
      avgDaily: parseFloat(avgDaily.toFixed(1)),
      peakDay: maxDay ? { date: maxDay.date, count: maxDay.total } : null,
      lowDay: minDay ? { date: minDay.date, count: minDay.total } : null,
      byType: volume.byType,
      trend: volume.trend,
      trendDescription: parseFloat(volume.trend) > 5 ? '近期箱量呈上升趋势' :
                        parseFloat(volume.trend) < -5 ? '近期箱量呈下降趋势' : '近期箱量基本平稳'
    };
  }

  static generateStorageSection(storage) {
    const highUtilBlocks = storage.byBlock.filter(b => parseFloat(b.rate) > 85);
    const lowUtilBlocks = storage.byBlock.filter(b => parseFloat(b.rate) < 40);
    
    return {
      totalSlots: storage.totalSlots,
      usedSlots: storage.usedSlots,
      utilizationRate: storage.utilizationRate,
      avgStorageDays: storage.avgStorageDays,
      durationDistribution: storage.durationDistribution,
      highUtilizationBlocks: highUtilBlocks,
      lowUtilizationBlocks: lowUtilBlocks,
      riskAssessment: parseFloat(storage.utilizationRate) > 85 ? 
        '堆场利用率较高，需关注容量风险' :
        parseFloat(storage.utilizationRate) > 70 ? 
        '堆场利用率中等，运行正常' : '堆场利用率较低，有充足空间'
    };
  }

  static generateEfficiencySection(efficiency) {
    const belowTarget = efficiency.byType.filter(e => parseFloat(e.avgEfficiency) < efficiency.targetEfficiency);
    
    return {
      equipmentUtilization: efficiency.equipmentUtilization,
      avgEfficiency: efficiency.avgEfficiency,
      opsPerHour: efficiency.opsPerHour,
      todayTotalOps: efficiency.todayTotalOps,
      byType: efficiency.byType,
      belowTargetTypes: belowTarget,
      assessment: parseFloat(efficiency.avgEfficiency) >= efficiency.targetEfficiency ?
        '装卸效率达标' : `装卸效率低于目标值${efficiency.targetEfficiency}箱/小时`
    };
  }

  static generateCongestionSection(congestion) {
    const highCongestion = congestion.congestionPoints.filter(c => c.level === '严重拥堵' || c.level === '中度拥堵');
    
    return {
      totalVehicles: congestion.totalVehicles,
      waitingVehicles: congestion.waitingVehicles,
      avgWaitingTime: congestion.avgWaitingTime,
      congestionIndex: congestion.congestionIndex,
      highCongestionPoints: highCongestion,
      congestionPoints: congestion.congestionPoints
    };
  }

  static generatePredictionSection(prediction) {
    const avgPredicted = _.meanBy(prediction.forecast, 'predictedTotal');
    const peakPredicted = _.maxBy(prediction.forecast, 'predictedTotal');
    
    return {
      forecastDays: prediction.forecast.length,
      avgPredicted: parseFloat(avgPredicted.toFixed(0)),
      peakDay: peakPredicted,
      trendDirection: prediction.trend.total.direction,
      suggestions: prediction.resourceSuggestions || [],
      seasonality: prediction.seasonality
    };
  }

  static generateOptimizationSection(optimization) {
    return {
      totalSuggestions: optimization.length,
      urgentCount: optimization.filter(s => s.level === '紧急').length,
      importantCount: optimization.filter(s => s.level === '重要').length,
      suggestions: optimization
    };
  }

  static generateAlerts(volume, storage, efficiency, congestion) {
    const alerts = [];
    
    if (parseFloat(storage.utilizationRate) > 85) {
      alerts.push({ level: '紧急', message: `堆场利用率${storage.utilizationRate}%，接近饱和` });
    }
    if (congestion.waitingVehicles > 15) {
      alerts.push({ level: '紧急', message: `等待车辆${congestion.waitingVehicles}辆，严重拥堵` });
    }
    if (parseFloat(efficiency.avgEfficiency) < efficiency.targetEfficiency * 0.8) {
      alerts.push({ level: '重要', message: `装卸效率${efficiency.avgEfficiency}低于目标值` });
    }
    if (parseFloat(storage.avgStorageDays) > 7) {
      alerts.push({ level: '重要', message: `平均堆存${storage.avgStorageDays}天，周转缓慢` });
    }
    if (parseFloat(volume.trend) < -10) {
      alerts.push({ level: '普通', message: '箱量持续下降趋势' });
    }
    
    return alerts;
  }

  static generateSummary(volume, storage, efficiency, congestion) {
    const alertCount = this.generateAlerts(volume, storage, efficiency, congestion).length;
    const overallStatus = alertCount === 0 ? '良好' : alertCount <= 2 ? '一般' : '需关注';
    
    let summaryText = `港口运营状态${overallStatus}。`;
    summaryText += `今日箱量${volume.total}箱，`;
    summaryText += `堆场利用率${storage.utilizationRate}%，`;
    summaryText += `装卸效率${efficiency.avgEfficiency}箱/小时，`;
    summaryText += `车辆拥堵指数${congestion.congestionIndex}。`;
    
    if (alertCount > 0) {
      summaryText += `共${alertCount}项需关注事项。`;
    }
    
    return { overallStatus, alertCount, text: summaryText };
  }

  static generateHTMLReport(report) {
    const alertColor = { '紧急': '#f5222d', '重要': '#faad14', '普通': '#1890ff' };
    
    const alertRows = report.alerts.map(a => 
      `<tr><td style="color:${alertColor[a.level]};font-weight:bold">${a.level}</td><td>${a.message}</td></tr>`
    ).join('');
    
    const metricRows = report.sections.overview.keyMetrics.map(m =>
      `<div style="display:inline-block;width:30%;padding:10px;margin:5px;background:#1a2a4a;border-radius:6px;text-align:center">
        <div style="color:#8c9eb5;font-size:12px">${m.label}</div>
        <div style="color:#4facfe;font-size:24px;font-weight:bold">${m.value}</div>
        <div style="color:#8c9eb5;font-size:12px">${m.unit}</div>
      </div>`
    ).join('');
    
    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${report.title}</title></head>
<body style="background:#0f1c30;color:#fff;font-family:'Microsoft YaHei',sans-serif;padding:30px">
  <div style="max-width:900px;margin:0 auto">
    <h1 style="text-align:center;background:linear-gradient(90deg,#4facfe,#00f2fe);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-size:28px">${report.title}</h1>
    <p style="text-align:center;color:#a0cfff">生成时间：${report.generatedAt}</p>
    
    <h2 style="color:#4facfe;border-left:3px solid #1890ff;padding-left:10px">核心指标</h2>
    <div style="text-align:center">${metricRows}</div>
    
    <h2 style="color:#4facfe;border-left:3px solid #1890ff;padding-left:10px;margin-top:20px">运营状态：${report.summary.overallStatus}</h2>
    <p style="color:#c0c8d0">${report.summary.text}</p>
    
    ${report.alerts.length > 0 ? `
    <h2 style="color:#faad14;border-left:3px solid #faad14;padding-left:10px;margin-top:20px">预警事项</h2>
    <table style="width:100%;border-collapse:collapse">
      <tr style="background:rgba(24,144,255,0.1)"><th style="padding:8px;text-align:left;color:#a0cfff">级别</th><th style="padding:8px;text-align:left;color:#a0cfff">内容</th></tr>
      ${alertRows}
    </table>` : ''}
    
    ${report.sections.predictionSection ? `
    <h2 style="color:#4facfe;border-left:3px solid #1890ff;padding-left:10px;margin-top:20px">预测与建议</h2>
    <p style="color:#c0c8d0">未来7天趋势：${report.sections.predictionSection.trendDirection}，日均预测${report.sections.predictionSection.avgPredicted}箱</p>` : ''}
    
    <div style="margin-top:30px;padding-top:15px;border-top:1px solid rgba(100,149,237,0.3);text-align:center;color:#8c9eb5;font-size:12px">
      集装箱流转分析平台 自动生成 | ${report.date}
    </div>
  </div>
</body></html>`;
  }
}

module.exports = DailyReportGenerator;
