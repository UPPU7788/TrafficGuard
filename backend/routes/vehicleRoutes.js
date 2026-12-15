const express = require('express');
const { body } = require('express-validator');
const vehicleController = require('../controllers/vehicleController');
const { protect, authorize } = require('../middleware/auth');
const { validateRequest, validateObjectIdParam } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', authorize('citizen', 'admin', 'officer', 'supervisor'), vehicleController.getVehicles);

router.post(
  '/',
  authorize('citizen', 'admin'),
  [
    body('registrationNumber').trim().notEmpty().withMessage('Registration number is required'),
    body('vehicleType').notEmpty().withMessage('Vehicle type is required'),
    body('brand').trim().notEmpty().withMessage('Brand is required'),
    body('model').trim().notEmpty().withMessage('Model is required'),
    body('registrationState').trim().notEmpty().withMessage('Registration state is required'),
    body('registrationDate').notEmpty().withMessage('Registration date is required'),
  ],
  validateRequest,
  vehicleController.createVehicle
);

router.put('/:id', authorize('citizen', 'admin'), validateObjectIdParam('id', 'vehicle ID'), vehicleController.updateVehicle);
router.delete('/:id', authorize('citizen', 'admin'), validateObjectIdParam('id', 'vehicle ID'), vehicleController.deleteVehicle);

module.exports = router;
