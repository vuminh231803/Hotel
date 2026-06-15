const express = require('express');
const router = express.Router();
const checkAuth = require('../middleware/checkauth');
const checkAdmin = require('../middleware/checkadmin');
const { 
  thanhToan, 
  layLichSuThanhToan, 
  layChiTietThanhToan, 
  layTatCaThanhToan,
  capNhatThanhToan,
  thongKeDoanhThu,
  handleStripeWebhook
} = require('../controllers/paymentcontroller');


// Route thanh toán - user cần đăng nhập
// POST /api/thanh-toan
router.post('/', checkAuth, thanhToan);
router.get('/lich-su', checkAuth, layLichSuThanhToan);
router.get('/my', checkAuth, layLichSuThanhToan);
router.get('/tat-ca', checkAuth, checkAdmin, layTatCaThanhToan);
router.get('/', checkAuth, checkAdmin, layTatCaThanhToan);
router.put('/:id', checkAuth, checkAdmin, capNhatThanhToan);
router.get('/thong-ke/doanh-thu', checkAuth, checkAdmin, thongKeDoanhThu);
router.get('/:id', checkAuth, layChiTietThanhToan);
router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  handleStripeWebhook
);
module.exports = router;
