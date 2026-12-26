const express = require('express');
const {
  createSale,
  getAllSales,
  getSale,
} = require('../controller/saleController');
const router = express.Router();
const { protect } = require('../middleware/auth');

router.use(protect);

// 4. Routes for sales collection (/api/v1/sales)
router.route('/').get(getAllSales).post(createSale);

// 5. Route for one sale (/api/v1/sales/:id)
router.route('/:id').get(getSale);

module.exports = router