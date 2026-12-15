const express = require('express');
const challanController = require('../controllers/challanController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', challanController.getChallans);
router.get(
  '/export/csv',
  authorize('officer', 'supervisor', 'finance', 'admin'),
  challanController.exportChallansCsv
);
router.get('/:id/pdf', challanController.downloadChallanPdf);
router.get('/:id', challanController.getChallanById);
router.post('/', authorize('officer', 'admin'), challanController.createChallan);

module.exports = router;
