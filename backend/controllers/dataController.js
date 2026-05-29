const mockData = require('../data/mockData');
const DataCleaner = require('../utils/dataCleaner');

exports.getGateData = (req, res) => {
  try {
    const { page = 1, pageSize = 50, direction, status } = req.query;
    let data = DataCleaner.cleanGateRecords(mockData.gateRecords);
    
    if (direction) {
      data = data.filter(r => r.direction === direction);
    }
    if (status) {
      data = data.filter(r => r.status === status);
    }
    
    const start = (page - 1) * pageSize;
    const paginatedData = data.slice(start, start + parseInt(pageSize));
    
    res.json({
      success: true,
      data: paginatedData,
      total: data.length,
      page: parseInt(page),
      pageSize: parseInt(pageSize)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getYardData = (req, res) => {
  try {
    const { block, isOccupied } = req.query;
    let data = DataCleaner.cleanYardData(mockData.yardData);
    
    if (block) {
      data = data.filter(y => y.block === block);
    }
    if (isOccupied !== undefined) {
      data = data.filter(y => y.isOccupied === (isOccupied === 'true'));
    }
    
    res.json({
      success: true,
      data,
      total: data.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getEquipmentData = (req, res) => {
  try {
    const { type, status } = req.query;
    let data = mockData.equipmentData;
    
    if (type) {
      data = data.filter(e => e.type === type);
    }
    if (status) {
      data = data.filter(e => e.status === status);
    }
    
    res.json({
      success: true,
      data,
      total: data.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getVehicleData = (req, res) => {
  try {
    const { status, location } = req.query;
    let data = mockData.vehicleData;
    
    if (status) {
      data = data.filter(v => v.status === status);
    }
    if (location) {
      data = data.filter(v => v.location === location);
    }
    
    res.json({
      success: true,
      data,
      total: data.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getContainerData = (req, res) => {
  try {
    const { page = 1, pageSize = 50, status, type } = req.query;
    let data = mockData.containerData;
    
    if (status) {
      data = data.filter(c => c.status === status);
    }
    if (type) {
      data = data.filter(c => c.type === type);
    }
    
    const start = (page - 1) * pageSize;
    const paginatedData = data.slice(start, start + parseInt(pageSize));
    
    res.json({
      success: true,
      data: paginatedData,
      total: data.length,
      page: parseInt(page),
      pageSize: parseInt(pageSize)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
