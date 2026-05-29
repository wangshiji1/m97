const express = require('express');
const router = express.Router();
const intelligenceController = require('../controllers/intelligenceController');

router.get('/prediction', intelligenceController.getPrediction);
router.get('/yard-optimization', intelligenceController.getYardOptimization);
router.get('/daily-report', intelligenceController.getDailyReport);
router.get('/report-history', intelligenceController.getReportHistory);
router.post('/push-report', intelligenceController.pushReport);

module.exports = router;
