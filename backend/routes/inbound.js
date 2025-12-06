const express = require('express');
const ctrl = require('../controllers/inboundController');
const router = express.Router();

router.post('/', ctrl.receiveWebhook);

module.exports = router;
