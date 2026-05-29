const _ = require('lodash');
const moment = require('moment');

class DataCleaner {
  static removeDuplicates(data, keyFields) {
    const seen = new Set();
    return data.filter(item => {
      const key = keyFields.map(f => item[f]).join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  static removeDuplicatesByTimeWindow(data, keyField, timeWindowMs = 300000) {
    const grouped = _.groupBy(data, keyField);
    const result = [];
    
    Object.values(grouped).forEach(group => {
      const sorted = _.sortBy(group, 'timestamp');
      let lastKeepTime = null;
      
      sorted.forEach(item => {
        const itemTime = new Date(item.timestamp).getTime();
        if (lastKeepTime === null || (itemTime - lastKeepTime) > timeWindowMs) {
          result.push(item);
          lastKeepTime = itemTime;
        }
      });
    });
    
    return result;
  }

  static validateContainerNo(containerNo) {
    if (!containerNo) return false;
    const pattern = /^[A-Z]{3}U\d{7}$/i;
    return pattern.test(containerNo) || containerNo.length >= 6;
  }

  static normalizeTimestamp(timestamp) {
    if (!timestamp) return null;
    const m = moment(timestamp);
    return m.isValid() ? m.format('YYYY-MM-DD HH:mm:ss') : null;
  }

  static cleanGateRecords(records) {
    let cleaned = this.removeDuplicatesByTimeWindow(records, 'containerNo', 300000);
    cleaned = this.removeDuplicates(cleaned, ['containerNo', 'direction', 'timestamp']);
    
    cleaned = cleaned.filter(r => 
      this.validateContainerNo(r.containerNo) && 
      ['进港', '出港'].includes(r.direction)
    );
    
    return cleaned.map(r => ({
      ...r,
      timestamp: this.normalizeTimestamp(r.timestamp),
      weight: r.weight > 0 ? r.weight : null
    }));
  }

  static cleanYardData(data) {
    return data.filter(d => {
      if (!d.position) return false;
      if (d.isOccupied && !d.containerNo) return false;
      return true;
    });
  }

  static fillMissingValues(data, field, defaultValue) {
    return data.map(item => ({
      ...item,
      [field]: item[field] !== undefined && item[field] !== null ? item[field] : defaultValue
    }));
  }

  static removeOutliers(data, field, min, max) {
    return data.filter(item => {
      const value = item[field];
      return value === null || value === undefined || (value >= min && value <= max);
    });
  }

  static calculateDistance(lat1, lng1, lat2, lng2) {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  static calculateSpeed(point1, point2) {
    const distance = this.calculateDistance(
      point1.latitude, point1.longitude,
      point2.latitude, point2.longitude
    );
    const timeDiff = (new Date(point2.timestamp) - new Date(point1.timestamp)) / 1000;
    if (timeDiff <= 0) return 0;
    return (distance / timeDiff) * 3.6;
  }

  static filterTrajectoryOutliers(trajectory, maxSpeedKmh = 80, maxJumpMeters = 500) {
    if (trajectory.length < 3) return trajectory;
    
    const sorted = _.sortBy(trajectory, 'timestamp');
    const filtered = [sorted[0]];
    
    for (let i = 1; i < sorted.length; i++) {
      const prevPoint = filtered[filtered.length - 1];
      const currPoint = sorted[i];
      
      const speed = this.calculateSpeed(prevPoint, currPoint);
      const distance = this.calculateDistance(
        prevPoint.latitude, prevPoint.longitude,
        currPoint.latitude, currPoint.longitude
      );
      
      if (speed <= maxSpeedKmh && distance <= maxJumpMeters) {
        filtered.push(currPoint);
      }
    }
    
    return this.movingAverageSmoothing(filtered);
  }

  static movingAverageSmoothing(points, windowSize = 3) {
    if (points.length < windowSize) return points;
    
    const smoothed = [];
    const halfWindow = Math.floor(windowSize / 2);
    
    for (let i = 0; i < points.length; i++) {
      const start = Math.max(0, i - halfWindow);
      const end = Math.min(points.length, i + halfWindow + 1);
      const window = points.slice(start, end);
      
      const avgLat = window.reduce((sum, p) => sum + p.latitude, 0) / window.length;
      const avgLng = window.reduce((sum, p) => sum + p.longitude, 0) / window.length;
      
      smoothed.push({
        ...points[i],
        latitude: parseFloat(avgLat.toFixed(6)),
        longitude: parseFloat(avgLng.toFixed(6)),
        isSmoothed: start !== i || end !== i + 1
      });
    }
    
    return smoothed;
  }

  static cleanVehicleTracks(vehicleData) {
    const grouped = _.groupBy(vehicleData, 'vehicleNo');
    const cleanedTracks = [];
    
    Object.entries(grouped).forEach(([vehicleNo, tracks]) => {
      const validTracks = tracks.filter(t => 
        t.latitude && t.longitude && 
        t.latitude >= -90 && t.latitude <= 90 &&
        t.longitude >= -180 && t.longitude <= 180
      );
      
      const smoothed = this.filterTrajectoryOutliers(validTracks, 60, 300);
      cleanedTracks.push(...smoothed);
    });
    
    return cleanedTracks;
  }

  static deduplicateByKeyAndTime(data, keyFields, timeField, timeWindow = 60000) {
    const resultMap = new Map();
    
    data.forEach(item => {
      const key = keyFields.map(f => item[f]).join('|');
      const itemTime = new Date(item[timeField]).getTime();
      
      if (!resultMap.has(key)) {
        resultMap.set(key, item);
      } else {
        const existing = resultMap.get(key);
        const existingTime = new Date(existing[timeField]).getTime();
        if (Math.abs(itemTime - existingTime) > timeWindow) {
          resultMap.set(`${key}_${itemTime}`, item);
        }
      }
    });
    
    return Array.from(resultMap.values());
  }

  static fuzzyMatch(str, searchStr, threshold = 0.6) {
    if (!str || !searchStr) return false;
    
    str = str.toString().toLowerCase();
    searchStr = searchStr.toString().toLowerCase();
    
    if (str.includes(searchStr)) return true;
    
    let matches = 0;
    for (const char of searchStr) {
      if (str.includes(char)) matches++;
    }
    return matches / searchStr.length >= threshold;
  }

  static flexibleFilter(data, filters) {
    return data.filter(item => {
      for (const [key, value] of Object.entries(filters)) {
        if (value === undefined || value === null || value === '') continue;
        
        const itemValue = item[key];
        
        if (Array.isArray(value)) {
          if (!value.includes(itemValue)) return false;
        } else if (typeof value === 'object') {
          if (value.min !== undefined && itemValue < value.min) return false;
          if (value.max !== undefined && itemValue > value.max) return false;
          if (value.contains && !this.fuzzyMatch(itemValue, value.contains)) return false;
        } else if (typeof value === 'string') {
          if (!this.fuzzyMatch(itemValue, value)) return false;
        } else {
          if (itemValue !== value) return false;
        }
      }
      return true;
    });
  }

  static validateAndClean(data, rules) {
    return data.map(item => {
      const cleaned = { ...item };
      
      rules.forEach(rule => {
        const { field, type, required, defaultValue, validation } = rule;
        let value = cleaned[field];
        
        if (required && (value === undefined || value === null || value === '')) {
          cleaned[field] = defaultValue;
          return;
        }
        
        if (validation && !validation(value)) {
          cleaned[field] = defaultValue;
          return;
        }
        
        switch (type) {
          case 'number':
            cleaned[field] = isNaN(parseFloat(value)) ? defaultValue : parseFloat(value);
            break;
          case 'string':
            cleaned[field] = value ? String(value).trim() : defaultValue;
            break;
          case 'date':
            cleaned[field] = moment(value).isValid() ? 
              moment(value).format('YYYY-MM-DD HH:mm:ss') : defaultValue;
            break;
        }
      });
      
      return cleaned;
    }).filter(item => item !== null);
  }
}

module.exports = DataCleaner;
