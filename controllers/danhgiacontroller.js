const pool = require('../config/database');

/**
 * Tạo đánh giá cho một phòng
 * Cho phép user đánh giá phòng đã ở qua
 * @param {Object} req - Request object chứa phong_id, so_sao, binh_luan
 * @param {Object} res - Response object
 */
const danhGiaPhong = async (req, res) => {
  try {
    // Lấy thông tin từ request body
    const { phong_id, so_sao, binh_luan } = req.body;
    const user_id = req.user.id; // Lấy user_id từ token JWT

    // Kiểm tra thông tin bắt buộc
    if (!phong_id || !so_sao) {
      return res.status(400).json({ 
        success: false, 
        message: 'Thiếu thông tin: phong_id, so_sao' 
      });
    }

    // Kiểm tra số sao hợp lệ (1-5)
    if (so_sao < 1 || so_sao > 5) {
      return res.status(400).json({ 
        success: false, 
        message: 'Số sao phải từ 1 đến 5' 
      });
    }

    // Kiểm tra phòng tồn tại không
    const roomCheck = await pool.query('SELECT id FROM phong WHERE id = $1', [phong_id]);
    if (roomCheck.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy phòng' 
      });
    }

    // Chỉ cho phép user đã từng đặt phòng này (không tính booking đã bị hủy) đánh giá
    const bookingCheck = await pool.query(
      `SELECT id FROM dat_phong 
       WHERE nguoi_dung_id = $1 
         AND phong_id = $2 
         AND trang_thai NOT IN ('da_huy')`,
      [user_id, phong_id]
    );
    if (bookingCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Chỉ user đã đặt phòng này mới được đánh giá'
      });
    }

    // Thêm đánh giá vào database
    const result = await pool.query(
      `INSERT INTO danh_gia (nguoi_dung_id, phong_id, so_sao, binh_luan) 
       VALUES ($1, $2, $3, $4)
       RETURNING id, so_sao, binh_luan, ngay_tao`,
      [user_id, phong_id, so_sao, binh_luan]
    );

    res.status(201).json({ 
      success: true, 
      message: 'Đánh giá thành công',
      data: result.rows[0]
    });
  } catch (err) {
    console.error('Lỗi tạo đánh giá:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy tất cả đánh giá của một phòng
 * @param {Object} req - Request object chứa phong_id
 * @param {Object} res - Response object
 */
const layDanhGiaCuaPhong = async (req, res) => {
  try {
    // Lấy phong_id từ URL params
    const { phong_id } = req.params;

    // Truy vấn tất cả đánh giá của phòng, kèm thông tin người đánh giá
    const result = await pool.query(
      `SELECT dg.id, dg.so_sao, dg.binh_luan, dg.ngay_tao, nd.ten as ten_nguoi_dung
       FROM danh_gia dg 
       JOIN nguoi_dung nd ON dg.nguoi_dung_id = nd.id 
       WHERE dg.phong_id = $1
       ORDER BY dg.ngay_tao DESC`, 
      [phong_id]
    );

    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    console.error('Lỗi lấy đánh giá phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy tất cả đánh giá trong hệ thống (chỉ Admin)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layTatCaDanhGia = async (req, res) => {
  try {
    // Truy vấn tất cả đánh giá, kèm thông tin phòng và người đánh giá
    const result = await pool.query(
      `SELECT dg.id, dg.so_sao, dg.binh_luan, dg.ngay_tao,
              nd.ten as ten_nguoi_dung,
              p.ten_phong
       FROM danh_gia dg 
       JOIN nguoi_dung nd ON dg.nguoi_dung_id = nd.id
       JOIN phong p ON dg.phong_id = p.id
       ORDER BY dg.ngay_tao DESC`
    );

    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    console.error('Lỗi lấy danh sách đánh giá:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

// Xuất các hàm để sử dụng trong routes
module.exports = { danhGiaPhong, layDanhGiaCuaPhong, layTatCaDanhGia };