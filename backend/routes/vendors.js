// routes/vendors.js
const express = require('express');
const ctrl = require('../controllers/vendorsController');
const router = express.Router();

router.get('/', ctrl.list);
router.post('/', ctrl.create);
router.put('/:id', ctrl.update);

module.exports = router;
