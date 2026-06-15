const express = require('express');
const router = express.Router();
const { datPhong, huyDatPhong, layDatPhongCuaToi, layTatCaDatPhong } = require('../controllers/datphongcontroller');
const checkAuth = require('../middleware/checkauth');

// ========== Booking Management Routes ==========

// GET /api/dat-phong
// Lấy tất cả đơn đặt phòng (dành cho debug)
// Response: { success, data, count }
router.get('/', layTatCaDatPhong);
router.post('/', checkAuth, datPhong);
router.delete('/:id', checkAuth, huyDatPhong);
router.get('/cua-toi', checkAuth, layDatPhongCuaToi);

module.exports = router;