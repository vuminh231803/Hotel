const pool = require('../config/database');

/**
 * Lấy danh sách tất cả người dùng (chỉ Admin)
 * Trả về danh sách user không bao gồm mật khẩu
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layDanhSachUser = async (req, res) => {
  try {
    // Truy vấn tất cả user từ database, không lấy mật khẩu vì bảo mật
    const result = await pool.query(
      'SELECT id, ten, email, vai_tro, hang_thanh_vien, ngay_tao FROM nguoi_dung ORDER BY id'
    );
    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    console.error('Lỗi lấy danh sách user:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy chi tiết thông tin một user (chỉ Admin)
 * @param {Object} req - Request object chứa user id
 * @param {Object} res - Response object
 */
const layChiTietUser = async (req, res) => {
  try {
    // Lấy user ID từ URL params
    const { id } = req.params;

    // Truy vấn thông tin user, không lấy mật khẩu
    const result = await pool.query(
      'SELECT id, ten, email, vai_tro, hang_thanh_vien, ngay_tao FROM nguoi_dung WHERE id = $1', 
      [id]
    );
    
    // Kiểm tra user có tồn tại không
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy user' 
      });
    }
    
    res.json({ 
      success: true, 
      data: result.rows[0] 
    });
  } catch (err) {
    console.error('Lỗi lấy chi tiết user:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Cập nhật thông tin user (chỉ Admin)
 * Chỉ cho phép cập nhật tên người dùng
 * @param {Object} req - Request object chứa user id và dữ liệu cập nhật
 * @param {Object} res - Response object
 */
const suaUser = async (req, res) => {
  try {
    // Lấy user ID từ URL params
    const { id } = req.params;
    // Lấy tên mới từ request body
    const { ten } = req.body;

    // Kiểm tra tên không bị trống
    if (!ten || ten.trim() === '') {
      return res.status(400).json({ 
        success: false, 
        message: 'Tên người dùng không được để trống' 
      });
    }

    // Kiểm tra user tồn tại không
    const userCheck = await pool.query('SELECT id FROM nguoi_dung WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy user' 
      });
    }

    // Cập nhật tên user
    const result = await pool.query(
      'UPDATE nguoi_dung SET ten = $1 WHERE id = $2 RETURNING id, ten',
      [ten, id]
    );

    res.json({ 
      success: true, 
      message: 'Cập nhật thông tin thành công',
      data: result.rows[0]
    });
  } catch (err) {
    console.error('Lỗi cập nhật user:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Xóa user (chỉ Admin)
 * CẢNH BÁO: Xóa user sẽ xóa tất cả dữ liệu liên quan
 * @param {Object} req - Request object chứa user id
 * @param {Object} res - Response object
 */
const xoaUser = async (req, res) => {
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

    // Bắt đầu transaction để đảm bảo tính toàn vẹn dữ liệu
    await pool.query('BEGIN');

    try {
      // Xóa các thanh toán liên quan đến booking của user
      await pool.query(
        `DELETE FROM thanh_toan WHERE booking_id IN (
          SELECT id FROM dat_phong WHERE nguoi_dung_id = $1
        )`,
        [id]
      );

      // Xóa các đánh giá của user
      await pool.query('DELETE FROM danh_gia WHERE nguoi_dung_id = $1', [id]);

      // Xóa các booking của user
      await pool.query('DELETE FROM dat_phong WHERE nguoi_dung_id = $1', [id]);

      // Xóa user
      await pool.query('DELETE FROM nguoi_dung WHERE id = $1', [id]);

      // Commit transaction
      await pool.query('COMMIT');

      res.json({ 
        success: true, 
        message: 'Xóa user thành công' 
      });
    } catch (txErr) {
      // Rollback nếu có lỗi
      await pool.query('ROLLBACK');
      throw txErr;
    }
  } catch (err) {
    console.error('Lỗi xóa user:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

// Xuất các hàm để sử dụng trong routes
module.exports = { 
  layDanhSachUser, 
  layChiTietUser, 
  suaUser, 
  xoaUser 
};