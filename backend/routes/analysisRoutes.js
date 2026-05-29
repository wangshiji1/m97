const express = require('express');
const router = express.Router();
const analysisController = require('../controllers/analysisController');

router.get('/volume', analysisController.getVolumeAnalysis);
router.get('/storage', analysisController.getStorageAnalysis);
router.get('/efficiency', analysisController.getEfficiencyAnalysis);
router.get('/congestion', analysisController.getCongestionAnalysis);
router.get('/dashboard', analysisController.getDashboardData);
router.get('/yard-heatmap', analysisController.getYardHeatmap);
router.get('/report', analysisController.getMultiDimensionReport);

module.exports = router;
