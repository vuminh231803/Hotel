const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
require('dotenv').config();

const dangKy = async (req, res) => {
  try {
    const { ten, email, mat_khau, so_dien_thoai } = req.body;

    if (!ten || !email || !mat_khau) {
      return res.status(400).json({
        success: false,
        message: 'Thieu thong tin dang ky: ten, email, mat_khau'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Email khong hop le'
      });
    }

    if (mat_khau.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Mat khau phai it nhat 6 ky tu'
      });
    }

    const hash = await bcrypt.hash(mat_khau, 12);

    await pool.query(
      `INSERT INTO nguoi_dung (ten, email, mat_khau, vai_tro, hang_thanh_vien, so_dien_thoai)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ten, email, hash, 'user', 'thuong', so_dien_thoai || null]
    );

    res.status(201).json({
      success: true,
      message: 'Dang ky thanh cong'
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Email da ton tai'
      });
    }

    console.error('Loi dang ky:', err.message);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
};

const dangNhap = async (req, res) => {
  try {
    const { email, mat_khau } = req.body;

    if (!email || !mat_khau) {
      return res.status(400).json({
        success: false,
        message: 'Thieu thong tin: email hoac mat khau'
      });
    }

    const result = await pool.query('SELECT * FROM nguoi_dung WHERE email = $1', [email]);

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Email khong ton tai'
      });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(mat_khau, user.mat_khau);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Sai mat khau'
      });
    }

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
      message: 'Dang nhap thanh cong',
      token,
      user: {
        id: user.id,
        ten: user.ten,
        email: user.email,
        vai_tro: user.vai_tro,
        hang_thanh_vien: user.hang_thanh_vien,
        so_dien_thoai: user.so_dien_thoai,
        dia_chi: user.dia_chi
      }
    });
  } catch (err) {
    console.error('Loi dang nhap:', err.message);
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
};

const getMe = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, ten, email, vai_tro, hang_thanh_vien, so_dien_thoai, dia_chi, ngay_tao
       FROM nguoi_dung
       WHERE id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Khong tim thay user' });
    }

    res.json({
      success: true,
      user: result.rows[0]
    });
  } catch (err) {
    console.error('Loi lay thong tin user:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

const capNhatMe = async (req, res) => {
  try {
    const { ten, so_dien_thoai, dia_chi } = req.body;

    if (!ten || ten.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Ten nguoi dung khong duoc de trong'
      });
    }

    const result = await pool.query(
      `UPDATE nguoi_dung
       SET ten = $1,
           so_dien_thoai = $2,
           dia_chi = $3
       WHERE id = $4
       RETURNING id, ten, email, vai_tro, hang_thanh_vien, so_dien_thoai, dia_chi, ngay_tao`,
      [ten.trim(), so_dien_thoai || null, dia_chi || null, req.user.id]
    );

    res.json({
      success: true,
      message: 'Cap nhat ho so thanh cong',
      user: result.rows[0]
    });
  } catch (err) {
    console.error('Loi cap nhat ho so:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = { dangKy, dangNhap, getMe, capNhatMe };
