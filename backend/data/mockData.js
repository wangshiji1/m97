const moment = require('moment');

const generateGateRecords = () => {
  const records = [];
  const directions = ['进港', '出港'];
  const containerTypes = ['20GP', '40GP', '40HQ', '45HQ'];
  const statuses = ['正常', '查验', '异常'];
  
  for (let i = 0; i < 500; i++) {
    const date = moment().subtract(Math.floor(Math.random() * 30), 'days');
    const hour = 6 + Math.floor(Math.random() * 16);
    date.hour(hour).minute(Math.floor(Math.random() * 60));
    
    records.push({
      id: `GATE${String(i + 1).padStart(6, '0')}`,
      containerNo: `CN${String(Math.floor(Math.random() * 900000) + 100000)}`,
      direction: directions[Math.floor(Math.random() * 2)],
      containerType: containerTypes[Math.floor(Math.random() * 4)],
      vehicleNo: `沪A${String(Math.floor(Math.random() * 90000) + 10000)}`,
      gateNo: `G${Math.floor(Math.random() * 8) + 1}`,
      status: statuses[Math.floor(Math.random() * 10) < 8 ? 0 : Math.floor(Math.random() * 2) + 1],
      timestamp: date.format('YYYY-MM-DD HH:mm:ss'),
      weight: Math.floor(Math.random() * 25000) + 1000
    });
  }
  return records.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
};

const generateYardData = () => {
  const blocks = ['A', 'B', 'C', 'D', 'E', 'F'];
  const yards = [];
  
  blocks.forEach(block => {
    for (let bay = 1; bay <= 10; bay++) {
      for (let row = 1; row <= 6; row++) {
        for (let tier = 1; tier <= 4; tier++) {
          const isOccupied = Math.random() > 0.3;
          yards.push({
            position: `${block}${String(bay).padStart(2, '0')}-${row}-${tier}`,
            block,
            bay,
            row,
            tier,
            isOccupied,
            containerNo: isOccupied ? `CN${String(Math.floor(Math.random() * 900000) + 100000)}` : null,
            containerType: isOccupied ? ['20GP', '40GP', '40HQ'][Math.floor(Math.random() * 3)] : null,
            arrivalTime: isOccupied ? moment().subtract(Math.floor(Math.random() * 15), 'days').format('YYYY-MM-DD HH:mm:ss') : null,
            temperature: Math.floor(Math.random() * 15) + 20
          });
        }
      }
    }
  });
  return yards;
};

const generateEquipmentData = () => {
  const types = ['岸桥', '场桥', '正面吊', '堆高机', '叉车'];
  const statuses = ['运行中', '待机', '维护中', '故障'];
  const equipments = [];
  
  for (let i = 0; i < 45; i++) {
    const type = types[Math.floor(Math.random() * types.length)];
    const status = statuses[Math.floor(Math.random() * 10) < 7 ? 0 : Math.floor(Math.random() * statuses.length)];
    const startTime = moment().subtract(Math.floor(Math.random() * 8), 'hours');
    
    equipments.push({
      id: `EQ${String(i + 1).padStart(3, '0')}`,
      name: `${type}${String(i + 1).padStart(2, '0')}`,
      type,
      status,
      location: ['A区', 'B区', 'C区', 'D区', '码头前沿'][Math.floor(Math.random() * 5)],
      operator: `操作员${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`,
      currentContainer: status === '运行中' ? `CN${String(Math.floor(Math.random() * 900000) + 100000)}` : null,
      todayOperations: Math.floor(Math.random() * 80) + 10,
      todayWorkingHours: status === '运行中' ? 
        parseFloat((moment().diff(startTime, 'hours', true)).toFixed(1)) : 
        parseFloat((Math.random() * 8).toFixed(1)),
      efficiency: parseFloat((Math.random() * 20 + 25).toFixed(1)),
      lastMaintenance: moment().subtract(Math.floor(Math.random() * 30), 'days').format('YYYY-MM-DD')
    });
  }
  return equipments;
};

const generateVehicleData = () => {
  const vehicles = [];
  const statuses = ['行驶中', '等待中', '装卸中', '已离场'];
  
  for (let i = 0; i < 80; i++) {
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const enterTime = moment().subtract(Math.floor(Math.random() * 180), 'minutes');
    
    vehicles.push({
      id: `VH${String(i + 1).padStart(4, '0')}`,
      vehicleNo: `沪A${String(Math.floor(Math.random() * 90000) + 10000)}`,
      driver: `司机${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String(i + 1)}`,
      containerNo: Math.random() > 0.1 ? `CN${String(Math.floor(Math.random() * 900000) + 100000)}` : null,
      status,
      location: ['闸口', 'A堆场', 'B堆场', 'C堆场', '码头前沿', '停车场'][Math.floor(Math.random() * 6)],
      enterTime: enterTime.format('YYYY-MM-DD HH:mm:ss'),
      waitingTime: status === '等待中' ? Math.floor(Math.random() * 45) + 5 : 0,
      currentSpeed: status === '行驶中' ? Math.floor(Math.random() * 15) + 5 : 0,
      destination: ['B堆场', 'C区', '码头前沿', '出场闸口'][Math.floor(Math.random() * 4)]
    });
  }
  return vehicles;
};

const generateContainerFlow = () => {
  const containers = [];
  const statuses = ['在港堆存', '装船中', '卸船中', '中转中', '已出港'];
  
  for (let i = 0; i < 1000; i++) {
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    const enterTime = moment().subtract(Math.floor(Math.random() * 20), 'days');
    
    containers.push({
      containerNo: `CN${String(Math.floor(Math.random() * 900000) + 100000)}`,
      type: ['20GP', '40GP', '40HQ', '45HQ'][Math.floor(Math.random() * 4)],
      status,
      location: status === '在港堆存' ? `A${String(Math.floor(Math.random() * 10) + 1).padStart(2, '0')}` : null,
      enterTime: enterTime.format('YYYY-MM-DD HH:mm:ss'),
      leaveTime: status === '已出港' ? enterTime.add(Math.floor(Math.random() * 10) + 1, 'days').format('YYYY-MM-DD HH:mm:ss') : null,
      storageDays: status === '已出港' ? 
        Math.floor(Math.random() * 10) + 1 : 
        moment().diff(enterTime, 'days'),
      origin: ['上海', '宁波', '深圳', '青岛', '天津'][Math.floor(Math.random() * 5)],
      destination: ['新加坡', '鹿特丹', '洛杉矶', '汉堡', '迪拜'][Math.floor(Math.random() * 5)],
      shipName: `中远${String.fromCharCode(65 + Math.floor(Math.random() * 26))}轮`
    });
  }
  return containers;
};

module.exports = {
  gateRecords: generateGateRecords(),
  yardData: generateYardData(),
  equipmentData: generateEquipmentData(),
  vehicleData: generateVehicleData(),
  containerData: generateContainerFlow()
};
