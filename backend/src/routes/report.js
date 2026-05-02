// src/routes/report.js
const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { create, getAll, updateStatus } = require('../controllers/reportController');

router.post('/',            authenticate, create);
router.get('/',             authenticate, getAll);
router.patch('/:id/status', authenticate, authorize('supervisor','admin'), updateStatus);

module.exports = router;
