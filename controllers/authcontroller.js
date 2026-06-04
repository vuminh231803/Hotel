const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
require('dotenv').config();

/**
 * Đăng ký tài khoản người dùng mới
 * Mã hóa mật khẩu trước khi lưu vào database
 * @param {Object} req - Request object chứa ten, email, mat_khau
 * @param {Object} res - Response object
 */
const dangKy = async (req, res) => {
  try {
    // Lấy thông tin từ request body
    const { ten, email, mat_khau } = req.body;

    // Kiểm tra thông tin bắt buộc
    if (!ten || !email || !mat_khau) {
      return res.status(400).json({ 
        success: false, 
        message: 'Thiếu thông tin đăng ký: ten, email, mat_khau' 
      });
    }

    // Kiểm tra email hợp lệ (format cơ bản)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email không hợp lệ' 
      });
    }

    // Kiểm tra mật khẩu có đủ độ dài không (tối thiểu 6 ký tự)
    if (mat_khau.length < 6) {
      return res.status(400).json({ 
        success: false, 
        message: 'Mật khẩu phải ít nhất 6 ký tự' 
      });
    }

    // Mã hóa mật khẩu bằng bcrypt (salt rounds = 12)
    const hash = await bcrypt.hash(mat_khau, 12);

    // Thêm người dùng mới vào database
    // vai_tro mặc định là 'user', hang_thanh_vien mặc định là 'thuong' (thường)
    await pool.query(
      `INSERT INTO nguoi_dung (ten, email, mat_khau, vai_tro, hang_thanh_vien) 
       VALUES ($1, $2, $3, $4, $5)`,
      [ten, email, hash, 'user', 'thuong']
    );

    res.status(201).json({ 
      success: true, 
      message: 'Đăng ký thành công' 
    });
  } catch (err) {
    // Kiểm tra lỗi email đã tồn tại (PostgreSQL error code 23505)
    if (err.code === '23505') {
      return res.status(409).json({ 
        success: false, 
        message: 'Email đã tồn tại' 
      });
    }
    console.error('Lỗi đăng ký:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Đăng nhập tài khoản
 * Kiểm tra email và mật khẩu, trả về JWT token nếu thành công
 * @param {Object} req - Request object chứa email, mat_khau
 * @param {Object} res - Response object
 */
const dangNhap = async (req, res) => {
  try {
    // Lấy thông tin từ request body
    const { email, mat_khau } = req.body;

    // Kiểm tra thông tin bắt buộc
    if (!email || !mat_khau) {
      return res.status(400).json({ 
        success: false, 
        message: 'Thiếu thông tin: email hoặc mật khẩu' 
      });
    }

    // Tìm người dùng có email này trong database
    const result = await pool.query(
      'SELECT * FROM nguoi_dung WHERE email = $1', 
      [email]
    );

    // Nếu không tìm thấy email
    if (result.rows.length === 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email không tồn tại' 
      });
    }

    // Lấy thông tin người dùng
    const user = result.rows[0];

    // So sánh mật khẩu nhập vào với mật khẩu đã lưu (được mã hóa)
    const isMatch = await bcrypt.compare(mat_khau, user.mat_khau);

    // Nếu mật khẩu không khớp
    if (!isMatch) {
      return res.status(400).json({ 
        success: false, 
        message: 'Sai mật khẩu' 
      });
    }

    // Tạo JWT token
    // Token chứa: user id, vai trò (user/admin), hạng thành viên
    // Token hết hạn sau 7 ngày
    const token = jwt.sign(
      { 
        id: user.id, 
        vai_tro: user.vai_tro, 
        hang_thanh_vien: user.hang_thanh_vien 
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({ 
      success: true, 
      message: 'Đăng nhập thành công',
      token,
      user: {
        id: user.id,
        ten: user.ten,
        email: user.email,
        vai_tro: user.vai_tro,
        hang_thanh_vien: user.hang_thanh_vien
      }
    });
  } catch (err) {
    console.error('Lỗi đăng nhập:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy thông tin người dùng hiện tại
 * Yêu cầu xác thực (có token JWT)
 * @param {Object} req - Request object chứa thông tin user từ token
 * @param {Object} res - Response object
 */
const getMe = (req, res) => {
  // req.user được set bởi middleware checkAuth từ JWT token
  res.json({ 
    success: true, 
    user: req.user 
  });
};

// Xuất các hàm để sử dụng trong routes
module.exports = { dangKy, dangNhap, getMe };