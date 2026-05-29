const _ = require('lodash');
const moment = require('moment');

class VolumePredictor {
  static movingAverage(series, windowSize = 7) {
    if (series.length < windowSize) {
      return series.length > 0 ? [_.mean(series)] : [0];
    }
    
    const result = [];
    for (let i = series.length - windowSize; i < series.length; i++) {
      const window = series.slice(i, i + windowSize);
      if (window.length === windowSize) {
        result.push(_.mean(window));
      }
    }
    return result;
  }

  static exponentialSmoothing(series, alpha = 0.3) {
    if (series.length === 0) return [];
    
    const result = [series[0]];
    for (let i = 1; i < series.length; i++) {
      const smoothed = alpha * series[i] + (1 - alpha) * result[i - 1];
      result.push(parseFloat(smoothed.toFixed(2)));
    }
    return result;
  }

  static doubleExponentialSmoothing(series, alpha = 0.3, beta = 0.1) {
    if (series.length < 2) return { level: series, trend: [0], forecast: series };
    
    let level = [series[0]];
    let trend = [series[1] - series[0]];
    
    for (let i = 1; i < series.length; i++) {
      const newLevel = alpha * series[i] + (1 - alpha) * (level[i - 1] + trend[i - 1]);
      const newTrend = beta * (newLevel - level[i - 1]) + (1 - beta) * trend[i - 1];
      level.push(parseFloat(newLevel.toFixed(2)));
      trend.push(parseFloat(newTrend.toFixed(2)));
    }
    
    const forecast = level.map((l, i) => parseFloat((l + trend[i]).toFixed(2)));
    
    return { level, trend, forecast };
  }

  static linearRegression(series) {
    const n = series.length;
    if (n < 2) return { slope: 0, intercept: series[0] || 0, r2: 0 };
    
    const x = series.map((_, i) => i);
    const sumX = _.sum(x);
    const sumY = _.sum(series);
    const sumXY = _.sum(x.map((xi, i) => xi * series[i]));
    const sumX2 = _.sum(x.map(xi => xi * xi));
    
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;
    
    const yMean = sumY / n;
    const ssTotal = _.sum(series.map(y => Math.pow(y - yMean, 2)));
    const ssResidual = _.sum(series.map((y, i) => Math.pow(y - (slope * i + intercept), 2)));
    const r2 = ssTotal > 0 ? 1 - ssResidual / ssTotal : 0;
    
    return { slope: parseFloat(slope.toFixed(4)), intercept: parseFloat(intercept.toFixed(2)), r2: parseFloat(r2.toFixed(4)) };
  }

  static calculateSeasonality(dailyData, period = 7) {
    if (dailyData.length < period * 2) return null;
    
    const dayOfWeekGroups = _.groupBy(dailyData, d => moment(d.date).day());
    const overallAvg = _.meanBy(dailyData, 'total');
    
    const seasonality = {};
    for (let day = 0; day < 7; day++) {
      const group = dayOfWeekGroups[day];
      if (group && group.length > 0) {
        seasonality[day] = {
          dayName: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day],
          avgVolume: parseFloat(_.meanBy(group, 'total').toFixed(1)),
          index: overallAvg > 0 ? parseFloat((_.meanBy(group, 'total') / overallAvg).toFixed(3)) : 1,
          sampleCount: group.length
        };
      }
    }
    
    return seasonality;
  }

  static predict(dailyData, forecastDays = 7) {
    const volumes = dailyData.map(d => d.total);
    const inbounds = dailyData.map(d => d.inbound);
    const outbounds = dailyData.map(d => d.outbound);
    
    const totalMA = this.movingAverage(volumes, 7);
    const inboundMA = this.movingAverage(inbounds, 7);
    const outboundMA = this.movingAverage(outbounds, 7);
    
    const totalDES = this.doubleExponentialSmoothing(volumes, 0.3, 0.1);
    const inboundDES = this.doubleExponentialSmoothing(inbounds, 0.3, 0.1);
    const outboundDES = this.doubleExponentialSmoothing(outbounds, 0.3, 0.1);
    
    const totalReg = this.linearRegression(volumes);
    const inboundReg = this.linearRegression(inbounds);
    const outboundReg = this.linearRegression(outbounds);
    
    const seasonality = this.calculateSeasonality(dailyData);
    
    const lastDate = dailyData.length > 0 ? 
      moment(dailyData[dailyData.length - 1].date) : moment();
    
    const forecast = [];
    const lastLevel = totalDES.level[totalDES.level.length - 1];
    const lastTrend = totalDES.trend[totalDES.trend.length - 1];
    const lastInLevel = inboundDES.level[inboundDES.level.length - 1];
    const lastInTrend = inboundDES.trend[inboundDES.trend.length - 1];
    const lastOutLevel = outboundDES.level[outboundDES.level.length - 1];
    const lastOutTrend = outboundDES.trend[outboundDES.trend.length - 1];
    
    for (let i = 1; i <= forecastDays; i++) {
      const forecastDate = moment(lastDate).add(i, 'days');
      const dayOfWeek = forecastDate.day();
      const seasonIndex = seasonality && seasonality[dayOfWeek] ? 
        seasonality[dayOfWeek].index : 1;
      
      const desTotal = lastLevel + (i * lastTrend);
      const regTotal = totalReg.slope * (volumes.length + i - 1) + totalReg.intercept;
      const combinedTotal = Math.round((desTotal * 0.6 + regTotal * 0.4) * seasonIndex);
      
      const desInbound = lastInLevel + (i * lastInTrend);
      const regInbound = inboundReg.slope * (inbounds.length + i - 1) + inboundReg.intercept;
      const combinedInbound = Math.round((desInbound * 0.6 + regInbound * 0.4) * seasonIndex);
      
      const desOutbound = lastOutLevel + (i * lastOutTrend);
      const regOutbound = outboundReg.slope * (outbounds.length + i - 1) + outboundReg.intercept;
      const combinedOutbound = Math.round((desOutbound * 0.6 + regOutbound * 0.4) * seasonIndex);
      
      forecast.push({
        date: forecastDate.format('YYYY-MM-DD'),
        dayOfWeek: seasonality && seasonality[dayOfWeek] ? 
          seasonality[dayOfWeek].dayName : '',
        predictedTotal: Math.max(0, combinedTotal),
        predictedInbound: Math.max(0, combinedInbound),
        predictedOutbound: Math.max(0, combinedOutbound),
        confidence: parseFloat(Math.max(0.5, 1 - i * 0.05).toFixed(2)),
        seasonIndex: parseFloat(seasonIndex.toFixed(3))
      });
    }
    
    return {
      forecast,
      seasonality,
      trend: {
        total: { slope: totalReg.slope, r2: totalReg.r2, direction: totalReg.slope > 0 ? '上升' : totalReg.slope < 0 ? '下降' : '平稳' },
        inbound: { slope: inboundReg.slope, r2: inboundReg.r2, direction: inboundReg.slope > 0 ? '上升' : inboundReg.slope < 0 ? '下降' : '平稳' },
        outbound: { slope: outboundReg.slope, r2: outboundReg.r2, direction: outboundReg.slope > 0 ? '上升' : outboundReg.slope < 0 ? '下降' : '平稳' }
      },
      smoothing: {
        total: { level: lastLevel, trend: lastTrend },
        inbound: { level: lastInLevel, trend: lastInTrend },
        outbound: { level: lastOutLevel, trend: lastOutTrend }
      }
    };
  }

  static generateResourceSuggestion(forecast) {
    const suggestions = [];
    
    const avgPredicted = _.meanBy(forecast.forecast, 'predictedTotal');
    const maxPredicted = _.maxBy(forecast.forecast, 'predictedTotal');
    const minPredicted = _.minBy(forecast.forecast, 'predictedTotal');
    
    const peakDays = forecast.forecast.filter(f => f.predictedTotal > avgPredicted * 1.2);
    const lowDays = forecast.forecast.filter(f => f.predictedTotal < avgPredicted * 0.8);
    
    if (forecast.trend.total.direction === '上升') {
      suggestions.push({
        type: '资源增配',
        level: '重要',
        title: '箱量上升趋势，建议增加装卸资源',
        detail: `近7天预测箱量呈上升趋势（斜率${forecast.trend.total.slope}），日均预测${avgPredicted.toFixed(0)}箱，建议提前增配岸桥和场桥。`,
        actions: [
          `增配${Math.ceil(avgPredicted / 50)}台岸桥作业线`,
          '增加正面吊和堆高机各2台',
          '预约加班操作人员'
        ]
      });
    }
    
    if (peakDays.length > 0) {
      suggestions.push({
        type: '高峰预警',
        level: '紧急',
        title: `${peakDays.length}天预测箱量超常，需重点保障`,
        detail: `峰值日${maxPredicted.date}预计${maxPredicted.predictedTotal}箱，超出均值${((maxPredicted.predictedTotal / avgPredicted - 1) * 100).toFixed(0)}%。`,
        actions: [
          `${maxPredicted.date}增开2条作业线`,
          '提前安排集卡转运',
          '协调海关加开查验通道'
        ]
      });
    }
    
    if (lowDays.length > 0) {
      suggestions.push({
        type: '资源节约',
        level: '普通',
        title: `${lowDays.length}天箱量偏低，可安排设备维护`,
        detail: `低谷日箱量约${minPredicted.predictedTotal}箱，可安排设备保养。`,
        actions: [
          '安排2-3台设备例行保养',
          '进行操作员培训',
          '堆场整理和盘点'
        ]
      });
    }
    
    if (forecast.seasonality) {
      const peakSeasonDay = Object.values(forecast.seasonality)
        .reduce((max, curr) => curr.index > max.index ? curr : max, { index: 0 });
      const lowSeasonDay = Object.values(forecast.seasonality)
        .reduce((min, curr) => curr.index < min.index ? curr : min, { index: Infinity });
      
      if (peakSeasonDay.index > 1.15) {
        suggestions.push({
          type: '周期规律',
          level: '重要',
          title: `${peakSeasonDay.dayName}为周期性高峰，建议常态化增配`,
          detail: `${peakSeasonDay.dayName}季节性指数${peakSeasonDay.index}，平均箱量${peakSeasonDay.avgVolume}箱。`,
          actions: [
            `每周${peakSeasonDay.dayName}固定增配1条作业线`,
            '调整排班制度'
          ]
        });
      }
    }
    
    return suggestions;
  }
}

module.exports = VolumePredictor;
