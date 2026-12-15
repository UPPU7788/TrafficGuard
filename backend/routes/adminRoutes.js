const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

// Shared read access for dashboards/forms (categories, schedules, regions)
router.get('/regions', adminController.getRegions);
router.get('/categories', adminController.getCategories);
router.get('/fine-schedules', adminController.getFineSchedules);
router.get('/analytics', authorize('admin', 'supervisor', 'finance', 'officer'), adminController.getDashboardAnalytics);
router.get('/officer-performance', authorize('admin', 'supervisor'), adminController.getOfficerPerformance);

// Admin-only management endpoints
router.get('/staff/next-id', authorize('admin'), adminController.getNextStaffId);
router.get('/staff', authorize('admin'), adminController.getStaffAccounts);
router.post('/staff', authorize('admin'), adminController.createStaffAccount);
router.put('/staff/:id', authorize('admin'), adminController.updateStaffAccount);
router.patch('/staff/:id/status', authorize('admin'), adminController.toggleStaffStatus);
router.post('/staff/:id/resend-invite', authorize('admin'), adminController.resendStaffInvite);

router.get('/users', authorize('admin'), adminController.getUsers);
router.post('/users', authorize('admin'), adminController.createUser);
router.put('/users/:id', authorize('admin'), adminController.updateUser);
router.delete('/users/:id', authorize('admin'), adminController.deleteUser);

router.post('/regions', authorize('admin'), adminController.createRegion);
router.put('/regions/:id', authorize('admin'), adminController.updateRegion);
router.delete('/regions/:id', authorize('admin'), adminController.deleteRegion);

router.post('/categories', authorize('admin'), adminController.createCategory);
router.put('/categories/:id', authorize('admin'), adminController.updateCategory);
router.delete('/categories/:id', authorize('admin'), adminController.deleteCategory);

router.post('/fine-schedules', authorize('admin'), adminController.upsertFineSchedule);
router.put('/fine-schedules/:id', authorize('admin'), adminController.updateFineSchedule);

router.post('/assign-officer', authorize('admin', 'supervisor'), adminController.assignReportOfficer);

router.get('/settings', authorize('admin'), adminController.getSystemSettings);
router.put('/settings', authorize('admin'), adminController.updateSystemSettings);
router.get('/audit-logs', authorize('admin', 'supervisor'), adminController.getAuditLogs);

module.exports = router;
