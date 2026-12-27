const express = require('express');
const router = express.Router();
const {getAllSupplier,createSupplier,updateSupplier,deleteSupplier} = require('../controller/supplierController');
const { protect, requireAdmin } = require('../middleware/auth');

router.use(protect);

router.get('/', getAllSupplier);
router.post('/', requireAdmin, createSupplier);
router.put('/:id', requireAdmin, updateSupplier);
router.delete('/:id', requireAdmin, deleteSupplier);

module.exports = router;