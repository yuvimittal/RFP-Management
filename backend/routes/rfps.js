const express = require('express');
const ctrl = require('../controllers/rfpsController');
const router = express.Router();

router.post('/', ctrl.createFromText);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.post('/:id/send', ctrl.sendToVendors);
router.get('/:id/compare', ctrl.compare);

module.exports = router;
