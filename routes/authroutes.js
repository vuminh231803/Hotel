const express = require('express');
const router = express.Router();
const { dangKy, dangNhap, getMe, capNhatMe } = require('../controllers/authcontroller');
const checkAuth = require('../middleware/checkauth');

// ========== Authentication Routes ==========

// POST /api/auth/dang-ky
// Đăng ký tài khoản mới
// Body: { ten, email, mat_khau }
// Response: { success, message }
router.post('/dang-ky', dangKy);
router.post('/dang-nhap', dangNhap);
router.get('/me', checkAuth, getMe);
router.put('/me', checkAuth, capNhatMe);

module.exports = router;
