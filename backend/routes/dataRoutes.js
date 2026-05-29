const express = require('express');
const router = express.Router();
const dataController = require('../controllers/dataController');

router.get('/gate', dataController.getGateData);
router.get('/yard', dataController.getYardData);
router.get('/equipment', dataController.getEquipmentData);
router.get('/vehicle', dataController.getVehicleData);
router.get('/containers', dataController.getContainerData);

module.exports = router;
