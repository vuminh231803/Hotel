const express = require('express');
const router = express.Router();
const { datPhong, huyDatPhong, layDatPhongCuaToi, layTatCaDatPhong } = require('../controllers/datphongcontroller');
const checkAuth = require('../middleware/checkauth');

// ========== Booking Management Routes ==========

// GET /api/dat-phong
// Lấy tất cả đơn đặt phòng (dành cho debug)
// Response: { success, data, count }
router.get('/', layTatCaDatPhong);

// POST /api/dat-phong
// Tạo đơn đặt phòng mới
// Headers: Authorization: Bearer <token>
// Body: { phong_id, ngay_nhan, ngay_tra }
// Response: { success, message, booking_id, ngay_tao }
router.post('/', checkAuth, datPhong);

// DELETE /api/dat-phong/:id
// Hủy một đơn đặt phòng
// Headers: Authorization: Bearer <token>
// Params: id (booking id)
// Response: { success, message }
router.delete('/:id', checkAuth, huyDatPhong);

// GET /api/dat-phong/cua-toi
// Lấy danh sách đơn đặt phòng của user hiện tại
// Headers: Authorization: Bearer <token>
// Response: { success, data, count }
router.get('/cua-toi', checkAuth, layDatPhongCuaToi);

module.exports = router;