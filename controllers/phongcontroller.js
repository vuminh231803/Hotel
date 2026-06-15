const pool = require('../config/database');

/**
 * Lấy danh sách tất cả các phòng
 * Không yêu cầu xác thực
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layDanhSachPhong = async (req, res) => {
  try {
    // Lấy hang thanh vien từ user (nếu đã đăng nhập)
    const isVIP = req.user && req.user.hang_thanh_vien === 'vip';
    
    let query = 'SELECT * FROM phong';
    let params = [];
    
    // Nếu user không phải VIP, chỉ hiển thị phòng thường 
    if (!isVIP) {
      query += " WHERE loai != 'vip'";
    }
    
    query += ' ORDER BY id';
    
    // Truy vấn phòng từ database
    const result = await pool.query(query, params);
    
    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length,
      is_vip: isVIP
    });
  } catch (err) {
    console.error('Lỗi lấy danh sách phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Thêm phòng mới (chỉ admin)
 * Yêu cầu xác thực admin
 * @param {Object} req - Request object chứa ten_phong, gia, loai
 * @param {Object} res - Response object
 */
const themPhong = async (req, res) => {
  try {
    // Lấy thông tin phòng từ request body
    const { ten_phong, gia, loai } = req.body;

    // Kiểm tra thông tin bắt buộc
    if (!ten_phong || !gia || !loai) {
      return res.status(400).json({ 
        success: false, 
        message: 'Thiếu thông tin: ten_phong, gia, loai' 
      });
    }

    // Kiểm tra giá hợp lệ (phải là số dương)
    if (typeof gia !== 'number' || gia <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Giá phòng phải là số dương' 
      });
    }

    // Kiểm tra loại phòng hợp lệ
    const validTypes = ['thuong', 'deluxe', 'vip'];
    if (!validTypes.includes(loai)) {
      return res.status(400).json({ 
        success: false, 
        message: `Loại phòng phải là một trong: ${validTypes.join(', ')}` 
      });
    }

    // Thêm phòng mới vào database
    const result = await pool.query(
      `INSERT INTO phong (ten_phong, gia, loai) 
       VALUES ($1, $2, $3)
       RETURNING id, ten_phong, gia, loai, ngay_tao`,
      [ten_phong, gia, loai]
    );

    res.status(201).json({ 
      success: true, 
      message: 'Thêm phòng thành công',
      data: result.rows[0]
    });
  } catch (err) {
    console.error('Lỗi thêm phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Cập nhật thông tin phòng (chỉ admin)
 * Yêu cầu xác thực admin
 * @param {Object} req - Request object chứa phòng id và dữ liệu cập nhật
 * @param {Object} res - Response object
 */
const suaPhong = async (req, res) => {
  try {
    // Lấy phòng ID từ URL params
    const { id } = req.params;
    // Lấy dữ liệu cập nhật từ request body
    const { ten_phong, gia, loai } = req.body;

    // Kiểm tra phòng tồn tại không
    const roomCheck = await pool.query('SELECT id FROM phong WHERE id = $1', [id]);
    if (roomCheck.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy phòng' 
      });
    }

    // Kiểm tra giá hợp lệ nếu được cập nhật
    if (gia !== undefined && (typeof gia !== 'number' || gia <= 0)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Giá phòng phải là số dương' 
      });
    }

    // Kiểm tra loại phòng hợp lệ nếu được cập nhật
    if (loai !== undefined) {
      const validTypes = ['thuong', 'deluxe', 'vip'];
      if (!validTypes.includes(loai)) {
        return res.status(400).json({ 
          success: false, 
          message: `Loại phòng phải là một trong: ${validTypes.join(', ')}` 
        });
      }
    }

    // Cập nhật phòng trong database
    const result = await pool.query(
      `UPDATE phong SET ten_phong = $1, gia = $2, loai = $3 
       WHERE id = $4
       RETURNING id, ten_phong, gia, loai, ngay_tao`,
      [ten_phong, gia, loai, id]
    );

    res.json({ 
      success: true, 
      message: 'Cập nhật phòng thành công',
      data: result.rows[0]
    });
  } catch (err) {
    console.error('Lỗi cập nhật phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Xóa phòng (chỉ admin)
 * Yêu cầu xác thực admin
 * @param {Object} req - Request object chứa phòng id
 * @param {Object} res - Response object
 */
const xoaPhong = async (req, res) => {
  try {
    // Lấy phòng ID từ URL params
    const { id } = req.params;

    // Kiểm tra phòng tồn tại không
    const roomCheck = await pool.query('SELECT id FROM phong WHERE id = $1', [id]);
    if (roomCheck.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy phòng' 
      });
    }

    // Kiểm tra phòng có booking nào không
    // Nếu có booking chưa bị hủy, không thể xóa phòng
    const bookingCheck = await pool.query(
      `SELECT id FROM dat_phong WHERE phong_id = $1 AND trang_thai != 'da_huy'`,
      [id]
    );

    if (bookingCheck.rows.length > 0) {
      return res.status(400).json({ 
        success: false, 
        message: 'Không thể xóa phòng vì còn có booking chưa hoàn tất' 
      });
    }

    // Xóa phòng khỏi database
    await pool.query('DELETE FROM phong WHERE id = $1', [id]);
    
    res.json({ 
      success: true, 
      message: 'Xóa phòng thành công' 
    });
  } catch (err) {
    console.error('Lỗi xóa phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy danh sách các phòng trống trong khoảng thời gian
 * Không yêu cầu xác thực - ai cũng xem được
 * User VIP xem được phòng cao cấp, user thường chỉ xem phòng thường
 * @param {Object} req - Request object chứa ngay_nhan, ngay_tra (query params)
 * @param {Object} res - Response object
 */
const layPhongTrong = async (req, res) => {
  // Lấy ngày nhận và ngày trả từ query params
  const { ngay_nhan, ngay_tra } = req.query;
  // Kiểm tra ngày nhận và ngày trả
  if (!ngay_nhan || !ngay_tra) {
    return res.status(400).json({ 
      success: false, 
      message: 'Thiếu ngày nhận hoặc ngày trả' 
    });
  }

  try {
    // Lấy hang thanh vien từ user (nếu đã đăng nhập)
    const isVIP = req.user && req.user.hang_thanh_vien === 'vip';
    
    // Truy vấn danh sách phòng trống
    // Lấy tất cả phòng không có booking nào trong khoảng thời gian yêu cầu
    let query = `
      SELECT * FROM phong 
      WHERE id NOT IN (
        SELECT phong_id FROM dat_phong 
        WHERE trang_thai NOT IN ('da_huy', 'hoan_thanh') 
          AND ngay_tra >= $1 
          AND ngay_nhan <= $2
      )
    `;
    
    // Nếu user không phải VIP, chỉ hiển thị phòng thường (không hiển thị phòng cao cấp)
    if (!isVIP) {
      query += " AND loai != 'vip'";
    }
    
    query += ' ORDER BY gia';
    
    const result = await pool.query(query, [ngay_nhan, ngay_tra]);

    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length,
      is_vip: isVIP
    });
  } catch (err) {
    console.error('Lỗi lấy phòng trống:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy thông tin chi tiết một phòng
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layChiTietPhong = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query('SELECT * FROM phong WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy phòng' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error('Lỗi lấy chi tiết phòng:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

// Xuất các hàm để sử dụng trong routes
module.exports = { 
  layDanhSachPhong, 
  themPhong, 
  suaPhong, 
  xoaPhong, 
  layPhongTrong,
  layChiTietPhong 
};