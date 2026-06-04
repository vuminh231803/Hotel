const express = require('express');
const router = express.Router();
const { dangKy, dangNhap, getMe } = require('../controllers/authcontroller');
const checkAuth = require('../middleware/checkauth');

// ========== Authentication Routes ==========

// POST /api/auth/dang-ky
// Đăng ký tài khoản mới
// Body: { ten, email, mat_khau }
// Response: { success, message }
router.post('/dang-ky', dangKy);

// POST /api/auth/dang-nhap
// Đăng nhập với email và mật khẩu
// Body: { email, mat_khau }
// Response: { success, token, user }
router.post('/dang-nhap', dangNhap);

// GET /api/auth/me
// Lấy thông tin user hiện tại (yêu cầu token)
// Headers: Authorization: Bearer <token>
// Response: { success, user }
router.get('/me', checkAuth, getMe);

module.exports = router;