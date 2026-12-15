const express = require('express');
const { body } = require('express-validator');
const challanController = require('../controllers/challanController');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest, validateObjectIdParam } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', challanController.getChallans);
router.get(
  '/export/csv',
  authorize('officer', 'supervisor', 'finance', 'admin'),
  challanController.exportChallansCsv
);
router.get(
  '/:id/pdf',
  validateObjectIdParam('id', 'challan ID'),
  challanController.downloadChallanPdf
);
router.get('/:id', validateObjectIdParam('id', 'challan ID'), challanController.getChallanById);
router.post(
  '/',
  authorize('officer', 'admin'),
  [body('reportId').isMongoId().withMessage('Valid reportId is required.')],
  validateRequest,
  challanController.createChallan
);

module.exports = router;
