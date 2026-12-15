const express = require('express');
const notificationController = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', notificationController.getMyNotifications);
router.put('/read-all', notificationController.markAllAsRead);
router.put('/:id/read', validateObjectIdParam('id', 'notification ID'), notificationController.markAsRead);
router.delete('/:id', validateObjectIdParam('id', 'notification ID'), notificationController.deleteNotification);

module.exports = router;
