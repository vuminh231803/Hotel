const express = require('express');
const router = express.Router();
const { layTatCaDatPhong, checkInBooking, checkOutBooking, lenVip, tinhDoanhThu, layTopUsers, confirmBooking, thongKeThanhToan } = require('../controllers/admincontroller');
const { layTatCaThanhToan } = require('../controllers/paymentcontroller');
const checkAuth = require('../middleware/checkauth');
const checkAdmin = require('../middleware/checkadmin');

router.get('/tat-ca-dat-phong', checkAuth, checkAdmin, layTatCaDatPhong);
router.put('/len-vip/:id', checkAuth, checkAdmin, lenVip);
router.put('/confirm/:bookingId', checkAuth, checkAdmin, confirmBooking);
router.put('/checkin/:bookingId', checkAuth, checkAdmin, checkInBooking);
router.put('/checkout/:bookingId', checkAuth, checkAdmin, checkOutBooking);
router.get('/doanh-thu', checkAuth, checkAdmin, tinhDoanhThu);
router.get('/top-users', checkAuth, checkAdmin, layTopUsers);

// Endpoint thống kê thanh toán riêng cho admin dashboard
router.get('/thanh-toan/thong-ke', checkAuth, checkAdmin, thongKeThanhToan);

router.get('/thanh-toan', checkAuth, checkAdmin, layTatCaThanhToan);

module.exports = router;