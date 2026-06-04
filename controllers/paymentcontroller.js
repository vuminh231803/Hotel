const pool = require('../config/database');

/**
 * Xử lý thanh toán cho đơn đặt phòng
 * Kiểm tra tính hợp lệ của booking, tính toán giá, và cập nhật trạng thái thanh toán
 * @param {Object} req - Request object chứa booking_id và thông tin thanh toán
 * @param {Object} res - Response object
 */
const thanhToan = async (req, res) => {
  const client = await pool.connect();
  try {
    // Lấy thông tin từ body request
    const { booking_id, phuong_thuc_thanh_toan } = req.body;
    const user_id = req.user.id; // Lấy user_id từ token JWT

    // Kiểm tra thông tin bắt buộc
    if (!booking_id || !phuong_thuc_thanh_toan) {
      return res.status(400).json({ 
        success: false, 
        message: 'Thiếu thông tin: booking_id hoặc phương thức thanh toán' 
      });
    }

    // Kiểm tra phương thức thanh toán hợp lệ
    const validMethods = ['the_credit', 'the_debit', 'vi_dien_tu', 'chuyen_khoan'];
    if (!validMethods.includes(phuong_thuc_thanh_toan)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Phương thức thanh toán không hợp lệ' 
      });
    }

    // Bắt đầu giao dịch (transaction)
    await client.query('BEGIN');

    // Lấy thông tin booking
    const bookingResult = await client.query(
      `SELECT dp.id, dp.nguoi_dung_id, dp.phong_id, dp.ngay_nhan, dp.ngay_tra, 
              dp.trang_thai, p.gia, p.ten_phong
       FROM dat_phong dp 
       JOIN phong p ON dp.phong_id = p.id 
       WHERE dp.id = $1`,
      [booking_id]
    );

    // Kiểm tra booking có tồn tại không
    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy đơn đặt phòng' 
      });
    }

    const booking = bookingResult.rows[0];

    // Kiểm tra booking có thuộc về user hiện tại không
    if (booking.nguoi_dung_id !== user_id) {
      await client.query('ROLLBACK');
      return res.status(403).json({ 
        success: false, 
        message: 'Bạn không có quyền thanh toán cho đơn này' 
      });
    }

    // Kiểm tra trạng thái booking (chỉ có thể thanh toán cho booking chờ xác nhận hoặc đã xác nhận)
    if (!['cho_xac_nhan', 'da_xac_nhan'].includes(booking.trang_thai)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        success: false, 
        message: `Không thể thanh toán cho booking có trạng thái: ${booking.trang_thai}` 
      });
    }

    // Tính số đêm ở
    const ngayNhan = new Date(booking.ngay_nhan);
    const ngayTra = new Date(booking.ngay_tra);
    const soNgay = Math.ceil((ngayTra - ngayNhan) / (1000 * 60 * 60 * 24));

    // Kiểm tra số ngày hợp lệ
    if (soNgay <= 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        success: false, 
        message: 'Thông tin ngày nhận/trả không hợp lệ' 
      });
    }

    // Tính tổng tiền (gia per night * số đêm)
    let tongTien = booking.gia * soNgay;
    
    // Lấy thông tin user để kiểm tra có phải VIP không
    const userResult = await client.query(
      'SELECT hang_thanh_vien FROM nguoi_dung WHERE id = $1',
      [user_id]
    );
    const user = userResult.rows[0];
    let discount_percent = 0;
    
    // Áp dụng giảm giá VIP (10%)
    if (user && user.hang_thanh_vien === 'vip') {
      discount_percent = 10;
      tongTien = tongTien * (1 - discount_percent / 100);
    }

    // Kiểm tra xem có lần thanh toán nào chưa hoàn thành không
    const existingPayment = await client.query(
      `SELECT id, trang_thai FROM thanh_toan 
       WHERE booking_id = $1 AND trang_thai = 'dang_xu_ly'`,
      [booking_id]
    );

    if (existingPayment.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        success: false, 
        message: 'Đơn thanh toán này đang được xử lý' 
      });
    }

    // Tạo bản ghi thanh toán mới với thông tin giảm giá
    const paymentResult = await client.query(
      `INSERT INTO thanh_toan 
       (booking_id, so_tien, phuong_thuc_thanh_toan, trang_thai, thoi_gian_tao, giam_gia_percent)
       VALUES ($1, $2, $3, 'dang_xu_ly', NOW(), $4)
       RETURNING id, so_tien, trang_thai`,
      [booking_id, tongTien, phuong_thuc_thanh_toan, discount_percent]
    );

    const payment = paymentResult.rows[0];

    // Mô phỏng xử lý thanh toán (trong thực tế sẽ gọi gateway thanh toán như Stripe, PayPal)
    // Giả lập: 90% thành công, 10% thất bại
    const isSuccess = Math.random() < 0.9;

    if (isSuccess) {
      // Cập nhật trạng thái thanh toán thành thành công
      await client.query(
        `UPDATE thanh_toan 
         SET trang_thai = 'da_thanh_toan', thoi_gian_thanh_toan = NOW() 
         WHERE id = $1`,
        [payment.id]
      );

      // Cập nhật trạng thái booking thành đã xác nhận
      await client.query(
        `UPDATE dat_phong 
         SET trang_thai = 'da_xac_nhan' 
         WHERE id = $1`,
        [booking_id]
      );

      // Commit transaction thành công
      await client.query('COMMIT');

      // Trả về response thành công
      return res.status(200).json({
        success: true,
        message: 'Thanh toán thành công',
        payment_id: payment.id,
        so_tien: payment.so_tien,
        trang_thai: 'da_thanh_toan',
        giam_gia_percent: discount_percent,
        ghi_chu: discount_percent > 0 ? `Áp dụng giảm ${discount_percent}% cho thành viên VIP` : 'Không áp dụng khuyến mãi'
      });
    } else {
      // Nếu thanh toán thất bại
      await client.query(
        `UPDATE thanh_toan 
         SET trang_thai = 'that_bai', thoi_gian_cap_nhat = NOW() 
         WHERE id = $1`,
        [payment.id]
      );

      await client.query('ROLLBACK');

      return res.status(400).json({
        success: false,
        message: 'Thanh toán thất bại. Vui lòng thử lại',
        payment_id: payment.id
      });
    }

  } catch (err) {
    // Nếu có lỗi, hoàn tất transaction
    await client.query('ROLLBACK');
    console.error('Lỗi trong quá trình thanh toán:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  } finally {
    // Giải phóng kết nối database
    client.release();
  }
};

/**
 * Lấy thông tin lịch sử thanh toán của user
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layLichSuThanhToan = async (req, res) => {
  try {
    const user_id = req.user.id; // Lấy user_id từ token JWT

    // Truy vấn tất cả thanh toán của user, kèm thông tin booking
    const result = await pool.query(
      `SELECT tt.id, tt.booking_id, tt.so_tien, tt.phuong_thuc_thanh_toan, 
              tt.trang_thai, tt.thoi_gian_tao, tt.thoi_gian_thanh_toan,
              dp.ngay_nhan, dp.ngay_tra, p.ten_phong
       FROM thanh_toan tt
       JOIN dat_phong dp ON tt.booking_id = dp.id
       JOIN phong p ON dp.phong_id = p.id
       WHERE dp.nguoi_dung_id = $1
       ORDER BY tt.thoi_gian_tao DESC`,
      [user_id]
    );

    res.json({ 
      success: true, 
      data: result.rows 
    });
  } catch (err) {
    console.error('Lỗi lấy lịch sử thanh toán:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy chi tiết thông tin một lần thanh toán
 * @param {Object} req - Request object chứa payment_id
 * @param {Object} res - Response object
 */
const layChiTietThanhToan = async (req, res) => {
  try {
    const { id } = req.params; // Lấy payment_id từ URL params
    const user_id = req.user.id; // Lấy user_id từ token JWT

    // Lấy thông tin thanh toán, kiểm tra quyền truy cập
    const result = await pool.query(
      `SELECT tt.id, tt.booking_id, tt.so_tien, tt.phuong_thuc_thanh_toan, 
              tt.trang_thai, tt.thoi_gian_tao, tt.thoi_gian_thanh_toan,
              dp.ngay_nhan, dp.ngay_tra, p.ten_phong, p.gia
       FROM thanh_toan tt
       JOIN dat_phong dp ON tt.booking_id = dp.id
       JOIN phong p ON dp.phong_id = p.id
       WHERE tt.id = $1 AND dp.nguoi_dung_id = $2`,
      [id, user_id]
    );

    // Kiểm tra thanh toán có tồn tại không
    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy thông tin thanh toán' 
      });
    }

    res.json({ 
      success: true, 
      data: result.rows[0] 
    });
  } catch (err) {
    console.error('Lỗi lấy chi tiết thanh toán:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Hủy thanh toán (chỉ có thể hủy nếu chưa thanh toán thành công)
 * @param {Object} req - Request object chứa payment_id
 * @param {Object} res - Response object
 */
const huyThanhToan = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params; // Lấy payment_id từ URL params
    const user_id = req.user.id; // Lấy user_id từ token JWT

    await client.query('BEGIN');

    // Lấy thông tin thanh toán
    const paymentResult = await client.query(
      `SELECT tt.id, tt.booking_id, tt.trang_thai
       FROM thanh_toan tt
       JOIN dat_phong dp ON tt.booking_id = dp.id
       WHERE tt.id = $1 AND dp.nguoi_dung_id = $2`,
      [id, user_id]
    );

    // Kiểm tra thanh toán có tồn tại không
    if (paymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy thanh toán' 
      });
    }

    const payment = paymentResult.rows[0];

    // Kiểm tra trạng thái thanh toán - chỉ có thể hủy nếu chưa thành công
    if (payment.trang_thai === 'da_thanh_toan') {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        success: false, 
        message: 'Không thể hủy thanh toán đã hoàn thành' 
      });
    }

    // Cập nhật trạng thái thanh toán thành đã hủy
    await client.query(
      `UPDATE thanh_toan SET trang_thai = 'da_huy', thoi_gian_cap_nhat = NOW() WHERE id = $1`,
      [id]
    );

    await client.query('COMMIT');

    res.json({ 
      success: true, 
      message: 'Hủy thanh toán thành công' 
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Lỗi hủy thanh toán:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  } finally {
    client.release();
  }
};

/**
 * Lấy thống kê doanh thu thanh toán (chỉ admin)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const thongKeDoanhThu = async (req, res) => {
  try {
    // Lấy thống kê doanh thu theo từng trạng thái
    const result = await pool.query(
      `SELECT 
        trang_thai,
        COUNT(*) as so_lan,
        SUM(so_tien) as tong_tien
       FROM thanh_toan
       WHERE trang_thai = 'da_thanh_toan'
       GROUP BY trang_thai`
    );

    // Lấy doanh thu theo ngày
    const revenueByDate = await pool.query(
      `SELECT DATE(thoi_gian_thanh_toan) as ngay, SUM(so_tien) as tong_tien
       FROM thanh_toan
       WHERE trang_thai = 'da_thanh_toan'
       GROUP BY DATE(thoi_gian_thanh_toan)
       ORDER BY ngay DESC LIMIT 30`
    );

    res.json({ 
      success: true, 
      summary: result.rows,
      daily_revenue: revenueByDate.rows
    });
  } catch (err) {
    console.error('Lỗi thống kê doanh thu:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

// Xuất các hàm để sử dụng trong routes
module.exports = { 
  thanhToan, 
  layLichSuThanhToan, 
  layChiTietThanhToan, 
  huyThanhToan,
  thongKeDoanhThu
};
