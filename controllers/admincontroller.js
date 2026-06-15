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
 * Xác nhận đơn đặt phòng (Duyệt booking)
 * Hỗ trợ duyệt các đơn ở trạng thái 'cho_xac_nhan', 'dang_xac_nhan' hoặc đã thanh toán cọc 'da_dat_coc'
 */
const confirmBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;

    const bookingResult = await pool.query(
      `SELECT id, trang_thai FROM dat_phong WHERE id = $1`,
      [bookingId]
    );

    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy booking' });
    }

    const booking = bookingResult.rows[0];
    
    // ĐỒ ÁN UPDATE: Chấp nhận thêm trạng thái 'da_dat_coc' để admin có thể phê duyệt/xác nhận thông tin phòng
    if (!['cho_xac_nhan', 'dang_xac_nhan', 'da_dat_coc'].includes(booking.trang_thai)) {
      return res.status(400).json({
        success: false,
        message: `Chỉ có thể xác nhận booking khi trạng thái là 'cho_xac_nhan', 'dang_xac_nhan' hoặc 'da_dat_coc'. Hiện tại: ${booking.trang_thai}`
      });
    }

    // Nếu đơn đã cọc thì giữ nguyên 'da_dat_coc' hoặc cập nhật tùy logic, ở đây chuẩn hóa chuyển sang 'da_xac_nhan' để sẵn sàng check-in
    const trangThaiMoi = booking.trang_thai === 'da_dat_coc' ? 'da_dat_coc' : 'da_xac_nhan';

    await pool.query(
      `UPDATE dat_phong SET trang_thai = $1, ngay_cap_nhat = NOW() WHERE id = $2`,
      [trangThaiMoi, bookingId]
    );

    res.json({ success: true, message: 'Xác nhận/Phê duyệt đơn đặt phòng thành công' });
  } catch (err) {
    console.error('Lỗi xác nhận booking:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Check-in một booking khi khách đã đến nhận phòng
 * Chỉ Admin mới được phép thực hiện
 */
const checkInBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;

    // Kiểm tra booking tồn tại
    const bookingResult = await pool.query(
      `SELECT id, trang_thai FROM dat_phong WHERE id = $1`,
      [bookingId]
    );

    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy booking' });
    }

    const booking = bookingResult.rows[0];

    // Chỉ cho phép check-in nếu booking đã được xác nhận (trạng thái 'da_xac_nhan')
  if (booking.trang_thai !== 'da_xac_nhan') {
      return res.status(400).json({
        success: false,
        message: `Lỗi quy trình! Không thể Check-in cho đơn hàng đang ở trạng thái [${booking.trang_thai}]. Đơn hàng này cần được Admin xác nhận (chuyển sang 'da_xac_nhan') trước khi khách nhận phòng.`
      });
    }
// Cập nhật trạng thái booking sang 'da_check_in' và lưu thời gian check-in
    await pool.query(
      `UPDATE dat_phong SET trang_thai = 'da_check_in', thoi_gian_check_in = NOW(), ngay_cap_nhat = NOW() WHERE id = $1`,
      [bookingId]
    );

    res.json({ success: true, message: 'Làm thủ tục Check-in và bàn giao phòng thành công!' });
  } catch (err) {
    console.error('Lỗi check-in booking:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Check-out một booking khi khách rời phòng
 * Chỉ Admin mới được phép thực hiện
 */
const checkOutBooking = async (req, res) => {
  try {
    const { bookingId } = req.params;

    // Kiểm tra booking tồn tại
    const bookingResult = await pool.query(
      `SELECT id, trang_thai FROM dat_phong WHERE id = $1`,
      [bookingId]
    );

    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy booking' });
    }

    const booking = bookingResult.rows[0];

    // Chỉ cho phép check-out nếu booking đã được check-in (trạng thái 'da_check_in')
    if (booking.trang_thai === 'da_check_in') {
      return res.status(400).json({
        success: false,
        message: "Đơn hàng này chưa thực hiện tất toán tiền phòng 70% còn lại. Vui lòng thực hiện thanh toán trước khi đóng thủ tục check-out!"
      });
    }

    // Phòng chỉ được phép bấm kết thúc khi trạng thái đã là 'da_check_out'
    if (booking.trang_thai !== 'da_check_out') {
      return res.status(400).json({
        success: false,
        message: `Chỉ có thể bấm kết thúc hồ sơ khi đơn phòng đã hoàn tất thanh toán (da_check_out). Hiện tại: ${booking.trang_thai}`
      });
    }

    // Chuyển sang trạng thái lưu trữ cuối cùng 'hoan_thanh'
    await pool.query(
      `UPDATE dat_phong SET trang_thai = 'hoan_thanh', thoi_gian_check_out = NOW(), ngay_cap_nhat = NOW() WHERE id = $1`,
      [bookingId]
    );

    res.json({ success: true, message: 'Hoàn tất hồ sơ Check-out, đóng phòng thành công!' });
  } catch (err) {
    console.error('Lỗi check-out booking:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Nâng cấp user lên VIP (chỉ Admin)
 * Cho phép user đặt phòng VIP và có ưu đãi đặc biệt
 */
const lenVip = async (req, res) => {
  try {
    const { id } = req.params;

    const userCheck = await pool.query('SELECT id FROM nguoi_dung WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy user' 
      });
    }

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

const thongKeThanhToan = async (req, res) => {
  try {
    const dailyRevenue = await pool.query(`
      SELECT DATE(thoi_gian_thanh_toan) as ngay, SUM(so_tien) as tong_tien
      FROM thanh_toan
      WHERE trang_thai = 'da_thanh_toan'
      GROUP BY DATE(thoi_gian_thanh_toan)
      ORDER BY ngay DESC
      LIMIT 30
    `);

    const summary = await pool.query(`
      SELECT trang_thai, COUNT(*) as so_lan, SUM(so_tien) as tong_tien
      FROM thanh_toan
      GROUP BY trang_thai
    `);

    res.json({
      success: true,
      daily_revenue: dailyRevenue.rows,
      summary: summary.rows,
    });
  } catch (err) {
    console.error('Lỗi thống kê thanh toán:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

const tinhDoanhThu = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT SUM(so_tien) as tong_doanh_thu, COUNT(*) as tong_so_lan
      FROM thanh_toan 
      WHERE trang_thai = 'da_thanh_toan'
    `);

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
 */
const layTopUsers = async (req, res) => {
  try {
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

module.exports = { 
  layTatCaDatPhong, 
  checkInBooking, 
  checkOutBooking, 
  lenVip, 
  tinhDoanhThu, 
  layTopUsers, 
  confirmBooking, 
  thongKeThanhToan 
};