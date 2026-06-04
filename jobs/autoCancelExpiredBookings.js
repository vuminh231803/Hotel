const pool = require('../config/database');

/**
 * Job tự động hủy các booking đã hết hạn thanh toán
 * Chạy định kỳ để kiểm tra và hủy booking
 * 
 * Quy tắc hủy:
 * - User thường: giữ phòng 15 phút, quá hạn sẽ auto hủy
 * - User VIP: giữ phòng 60 phút, quá hạn sẽ auto hủy
 */

const autoCancelExpiredBookings = async () => {
  try {
    console.log(`⏰ [${new Date().toISOString()}] Kiểm tra booking hết hạn...`);

    // Tìm các booking chưa thanh toán và đã quá hạn thời gian giữ phòng
    const expiredBookings = await pool.query(`
      SELECT dp.id, dp.nguoi_dung_id, dp.phong_id, dp.thoi_gian_het_han, u.hang_thanh_vien
      FROM dat_phong dp
      JOIN nguoi_dung u ON dp.nguoi_dung_id = u.id
      WHERE dp.trang_thai = 'cho_xac_nhan' 
        AND dp.thoi_gian_het_han IS NOT NULL
        AND dp.thoi_gian_het_han <= NOW()
      ORDER BY dp.id ASC
      LIMIT 100
    `);

    if (expiredBookings.rows.length === 0) {
      console.log(`✅ Không có booking nào hết hạn`);
      return;
    }

    console.log(`⚠️ Tìm thấy ${expiredBookings.rows.length} booking hết hạn. Đang hủy...`);

    // Hủy từng booking
    for (const booking of expiredBookings.rows) {
      try {
        // Cập nhật trạng thái booking thành "đã hủy"
        await pool.query(
          `UPDATE dat_phong 
           SET trang_thai = 'da_huy', ngay_cap_nhat = NOW() 
           WHERE id = $1`,
          [booking.id]
        );

        // Cập nhật trạng thái thanh toán (nếu có) thành "đã hủy"
        await pool.query(
          `UPDATE thanh_toan 
           SET trang_thai = 'da_huy', thoi_gian_cap_nhat = NOW() 
           WHERE booking_id = $1`,
          [booking.id]
        );

        console.log(
          ` Hủy booking ID #${booking.id} (User: ${booking.hang_thanh_vien}) - Quá hạn`
        );
      } catch (err) {
        console.error(
          ` Lỗi hủy booking ID #${booking.id}:`,
          err.message
        );
      }
    }

    console.log(` Hoàn tất hủy ${expiredBookings.rows.length} booking hết hạn`);
  } catch (err) {
    console.error(' Lỗi trong job auto-cancel:', err.message);
  }
};

/**
 * Khởi động job auto-cancel
 * Chạy mỗi 5 phút để kiểm tra booking hết hạn
 */
const startAutoCancelJob = () => {
  // Chạy lần đầu tiên ngay lập tức
  autoCancelExpiredBookings();

  // Sau đó chạy mỗi 5 phút (300000 ms)
  const intervalId = setInterval(autoCancelExpiredBookings, 5 * 60 * 1000);

  console.log(' Job auto-cancel booking đã khởi động (chạy mỗi 5 phút)');

  return intervalId;
};

/**
 * Dừng job auto-cancel
 */
const stopAutoCancelJob = (intervalId) => {
  if (intervalId) {
    clearInterval(intervalId);
    console.log(' Job auto-cancel booking đã dừng');
  }
};

module.exports = {
  autoCancelExpiredBookings,
  startAutoCancelJob,
  stopAutoCancelJob
};
