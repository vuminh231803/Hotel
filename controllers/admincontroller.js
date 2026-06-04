const pool = require('../config/database');

/**
 * Lấy tất cả các đơn đặt phòng (chỉ Admin)
 * Hiển thị thông tin chi tiết của tất cả booking
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layTatCaDatPhong = async (req, res) => {
  try {
    // Truy vấn tất cả booking với thông tin user và phòng
    const result = await pool.query(`
      SELECT dp.*, u.ten as ten_nguoi_dung, p.ten_phong 
      FROM dat_phong dp 
      JOIN nguoi_dung u ON dp.nguoi_dung_id = u.id 
      JOIN phong p ON dp.phong_id = p.id 
      ORDER BY dp.ngay_tao DESC
    `);
    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    console.error('Lỗi lấy danh sách booking:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Nâng cấp user lên VIP (chỉ Admin)
 * Cho phép user đặt phòng VIP và có ưu đãi đặc biệt
 * @param {Object} req - Request object chứa user id
 * @param {Object} res - Response object
 */
const lenVip = async (req, res) => {
  try {
    // Lấy user ID từ URL params
    const { id } = req.params;

    // Kiểm tra user tồn tại không
    const userCheck = await pool.query('SELECT id FROM nguoi_dung WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy user' 
      });
    }

    // Cập nhật hạng thành viên thành 'vip'
    await pool.query(
      `UPDATE nguoi_dung SET hang_thanh_vien = 'vip' WHERE id = $1`,
      [id]
    );
    res.json({ 
      success: true, 
      message: 'Nâng cấp VIP thành công' 
    });
  } catch (err) {
    console.error('Lỗi nâng cấp VIP:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Tính tổng doanh thu từ thanh toán (chỉ Admin)
 * Lấy tổng tiền từ tất cả các thanh toán đã hoàn thành
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const tinhDoanhThu = async (req, res) => {
  try {
    // Truy vấn tính tổng doanh thu từ thanh toán thành công
    const result = await pool.query(`
      SELECT SUM(so_tien) as tong_doanh_thu, COUNT(*) as tong_so_lan
      FROM thanh_toan 
      WHERE trang_thai = 'da_thanh_toan'
    `);

    // Lấy kết quả
    const doanhThu = result.rows[0];

    res.json({ 
      success: true, 
      data: {
        tong_doanh_thu: doanhThu.tong_doanh_thu || 0,
        tong_so_lan: doanhThu.tong_so_lan || 0
      }
    });
  } catch (err) {
    console.error('Lỗi tính doanh thu:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy top 10 users chi tiêu nhiều nhất (chỉ Admin)
 * Hiển thị danh sách users có tổng doanh thu thanh toán cao nhất
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layTopUsers = async (req, res) => {
  try {
    // Truy vấn lấy top 10 users theo tổng chi tiêu
    const result = await pool.query(`
      SELECT 
        u.id,
        u.ten,
        u.email,
        u.hang_thanh_vien,
        COUNT(DISTINCT dp.id) as tong_booking,
        COUNT(DISTINCT tt.id) as tong_thanh_toan,
        SUM(tt.so_tien) as tong_chi_tieu,
        AVG(dg.so_sao) as danh_gia_trung_binh
      FROM nguoi_dung u
      LEFT JOIN dat_phong dp ON u.id = dp.nguoi_dung_id
      LEFT JOIN thanh_toan tt ON dp.id = tt.booking_id AND tt.trang_thai = 'da_thanh_toan'
      LEFT JOIN danh_gia dg ON u.id = dg.nguoi_dung_id
      GROUP BY u.id, u.ten, u.email, u.hang_thanh_vien
      ORDER BY tong_chi_tieu DESC NULLS LAST
      LIMIT 10
    `);

    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    console.error('Lỗi lấy top users:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

// Xuất các hàm để sử dụng trong routes
module.exports = { layTatCaDatPhong, lenVip, tinhDoanhThu, layTopUsers };