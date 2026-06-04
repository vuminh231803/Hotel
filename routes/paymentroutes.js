const express = require('express');
const router = express.Router();
const checkAuth = require('../middleware/checkauth');
const checkAdmin = require('../middleware/checkadmin');
const { 
  thanhToan, 
  layLichSuThanhToan, 
  layChiTietThanhToan, 
  huyThanhToan,
  thongKeDoanhThu 
} = require('../controllers/paymentcontroller');

// Route thanh toán - user cần đăng nhập
router.post('/thanh-toan', checkAuth, thanhToan);

// Route lấy lịch sử thanh toán của user - user cần đăng nhập
router.get('/lich-su', checkAuth, layLichSuThanhToan);

// Route lấy chi tiết thanh toán - user cần đăng nhập
router.get('/:id', checkAuth, layChiTietThanhToan);

// Route hủy thanh toán - user cần đăng nhập
router.delete('/:id', checkAuth, huyThanhToan);

// Route thống kê doanh thu - chỉ admin mới được truy cập
router.get('/thong-ke/doanh-thu', checkAuth, checkAdmin, thongKeDoanhThu);

module.exports = router;
