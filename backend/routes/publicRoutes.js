const express = require('express');
const publicController = require('../controllers/publicController');

const router = express.Router();

router.get('/landing', publicController.getLandingData);
router.get('/challan-lookup', publicController.lookupChallan);

module.exports = router;
