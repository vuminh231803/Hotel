const express = require('express');
const router = express.Router();
const { 
  layDanhSachPhong, 
  themPhong, 
  suaPhong, 
  xoaPhong, 
  layPhongTrong 
} = require('../controllers/phongcontroller');
const checkAuth = require('../middleware/checkauth');
const checkAuthOptional = require('../middleware/checkAuthOptional');
const checkAdmin = require('../middleware/checkadmin');

// ========== Room Management Routes ==========

// GET /api/phong
// Lấy danh sách tất cả phòng
// Response: { success, data, count }
router.get('/', checkAuthOptional, layDanhSachPhong);

// GET /api/phong/phong-trong
// Lấy danh sách phòng trống trong khoảng thời gian
// Query: ?ngay_nhan=YYYY-MM-DD&ngay_tra=YYYY-MM-DD
// Response: { success, data, count }
router.get('/phong-trong', checkAuthOptional, layPhongTrong);

// POST /api/phong
// Thêm phòng mới (chỉ Admin)
// Headers: Authorization: Bearer <token>
// Body: { ten_phong, gia, loai }
// Response: { success, message, data }
router.post('/', checkAuth, checkAdmin, themPhong);

// PUT /api/phong/:id
// Cập nhật thông tin phòng (chỉ Admin)
// Headers: Authorization: Bearer <token>
// Body: { ten_phong, gia, loai }
// Response: { success, message, data }
router.put('/:id', checkAuth, checkAdmin, suaPhong);

// DELETE /api/phong/:id
// Xóa phòng (chỉ Admin)
// Headers: Authorization: Bearer <token>
// Response: { success, message }
router.delete('/:id', checkAuth, checkAdmin, xoaPhong);

module.exports = router;