const pool = require('../config/database');
const Stripe = require('stripe');
if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error('Missing STRIPE_SECRET_KEY in .env');
}
const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * API Xử lý Thanh toán (Hỗ trợ Đặt cọc 30% qua Stripe, Tất toán 70% qua Stripe HOẶC Tất toán bằng QR tại quầy)
 * POST /api/thanh-toan
 */
const thanhToan = async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    const { booking_id, phuong_thuc_thanh_toan, loai_thanh_toan } = req.body;
    const user_id = req.user.id;
    const user_role = req.user.vai_tro; // Lấy vai trò để phân quyền tất toán tại quầy

    // 1. Kiểm tra đầu vào cơ bản
    if (!booking_id || !phuong_thuc_thanh_toan || !loai_thanh_toan) {
      return res.status(400).json({
        success: false,
        message: 'Thiếu thông tin bắt buộc: booking_id, phuong_thuc_thanh_toan hoặc loai_thanh_toan',
      });
    }

    // Kiểm tra phương thức thanh toán hợp lệ
    if (!['the_credit', 'qr_tai_quay'].includes(phuong_thuc_thanh_toan)) {
      return res.status(400).json({
        success: false,
        message: 'Phương thức thanh toán không hợp lệ (Chỉ chấp nhận: the_credit hoặc qr_tai_quay)',
      });
    }

    // Kiểm tra loại đợt thanh toán hợp lệ
    if (!['dat_coc_30', 'thanh_toan_70'].includes(loai_thanh_toan)) {
      return res.status(400).json({
        success: false,
        message: 'Loại thanh toán không hợp lệ (Chỉ chấp nhận: dat_coc_30 hoặc thanh_toan_70)',
      });
    }

    // Ràng buộc nghiệp vụ: Đặt cọc 30% bắt buộc phải qua Stripe (the_credit), không được cọc tại quầy
    if (loai_thanh_toan === 'dat_coc_30' && phuong_thuc_thanh_toan === 'qr_tai_quay') {
      return res.status(400).json({
        success: false,
        message: 'Quy trình bắt buộc đặt cọc 30% trực tuyến qua thẻ tín dụng để giữ phòng!',
      });
    }

    await client.query('BEGIN');
    transactionStarted = true;

    // 2. Lấy và khóa bản ghi Booking để xử lý đồng thời (FOR UPDATE)
    const bookingResult = await client.query(
      `SELECT dp.id, dp.nguoi_dung_id, dp.phong_id, dp.ngay_nhan, dp.ngay_tra,
              dp.trang_thai, p.gia, p.ten_phong
       FROM dat_phong dp
       JOIN phong p ON dp.phong_id = p.id
       WHERE dp.id = $1 FOR UPDATE`,
      [booking_id]
    );

    if (bookingResult.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ success: false, message: 'Không tìm thấy đơn đặt phòng này' });
    }

    const booking = bookingResult.rows[0];

    // 3. Phân quyền người thực hiện
    if (loai_thanh_toan === 'dat_coc_30') {
      // Đợt cọc: Chỉ chính chủ booking mới được thanh toán
      if (booking.nguoi_dung_id !== user_id) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(403).json({ success: false, message: 'Bạn không có quyền thanh toán cho đơn đặt phòng này' });
      }
      // Kiểm tra trạng thái booking hợp lệ cho đợt cọc
      if (booking.trang_thai !== 'cho_xac_nhan') {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(400).json({ success: false, message: 'Đơn hàng không nằm ở trạng thái chờ đặt cọc' });
      }
    } else if (loai_thanh_toan === 'thanh_toan_70') {
      // Đợt tất toán bằng QR tại quầy: Bắt buộc phải là ADMIN (Lễ tân) xác nhận
      if (phuong_thuc_thanh_toan === 'qr_tai_quay' && user_role !== 'admin') {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(403).json({ success: false, message: 'Chỉ nhân viên Admin/Lễ tân mới có quyền xác nhận thanh toán QR tại quầy' });
      }
      // Đợt tất toán bằng Stripe (the_credit): Cho phép khách tự trả hoặc Admin hỗ trợ tạo link
      if (phuong_thuc_thanh_toan === 'the_credit' && booking.nguoi_dung_id !== user_id && user_role !== 'admin') {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(403).json({ success: false, message: 'Bạn không có quyền xử lý tất toán cho đơn này' });
      }
      // Kiểm tra trạng thái booking hợp lệ cho đợt tất toán (Phải đang trong quá trình lưu trú)
      if (booking.trang_thai !== 'da_check_in') {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(400).json({ success: false, message: 'Chỉ có thể tất toán hóa đơn 70% khi phòng đã được check-in' });
      }
    }

    // 4. Tính toán số ngày và tổng tiền gốc của Booking
    const ngayNhan = new Date(booking.ngay_nhan);
    const ngayTra = new Date(booking.ngay_tra);
    const soNgay = Math.ceil((ngayTra - ngayNhan) / (1000 * 60 * 60 * 24));
    if (soNgay <= 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({ success: false, message: 'Thông tin ngày nhận/trả phòng không hợp lệ' });
    }

    let tongTienBooking = booking.gia * soNgay;
    let discount_percent = 0;

    // Kiểm tra ưu đãi giảm giá nếu chủ đơn là thành viên VIP
    const userResult = await client.query(
      'SELECT hang_thanh_vien FROM nguoi_dung WHERE id = $1',
      [booking.nguoi_dung_id]
    );
    if (userResult.rows[0]?.hang_thanh_vien === 'vip') {
      discount_percent = 10;
      tongTienBooking = tongTienBooking * (1 - discount_percent / 100);
    }

    // Chia tỷ lệ số tiền cần thu dựa trên loại đợt thanh toán
    let soTienThanhToan = 0;
    let moTaHoadon = '';

    if (loai_thanh_toan === 'dat_coc_30') {
      soTienThanhToan = tongTienBooking * 0.3;
      moTaHoadon = `[Đợt 1 - Cọc 30%] Đơn hàng #${booking_id} - Phòng ${booking.ten_phong}`;
    } else {
      soTienThanhToan = tongTienBooking * 0.7;
      moTaHoadon = `[Đợt 2 - Tất toán 70%] Đơn hàng #${booking_id} - Phòng ${booking.ten_phong}`;
    }

    // 5. Kiểm tra trùng lặp giao dịch (Idempotency chống spam click tạo hóa đơn đè)
    const existingPayment = await client.query(
      `SELECT id FROM thanh_toan 
       WHERE booking_id = $1 AND loai_thanh_toan = $2 AND trang_thai IN ('dang_xu_ly', 'da_thanh_toan')`,
      [booking_id, loai_thanh_toan]
    );
    if (existingPayment.rows.length > 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({ success: false, message: `Yêu cầu dịch vụ cho [${loai_thanh_toan}] đã hoặc đang được xử lý.` });
    }

    // ==========================================
    // NHÁNH XỬ LÝ 1: THANH TOÁN QR TẠI QUẦY (ADMIN XÁC NHẬN TRỰC TIẾP)
    // ==========================================
    if (phuong_thuc_thanh_toan === 'qr_tai_quay') {
      // Tạo bản ghi thanh toán ở trạng thái 'da_thanh_toan' lập tức (Vì Admin đã thấy tiền chuyển khoản thực tế)
      const paymentResult = await client.query(
        `INSERT INTO thanh_toan
         (booking_id, so_tien, phuong_thuc_thanh_toan, trang_thai, thoi_gian_tao, thoi_gian_thanh_toan, giam_gia_percent, loai_thanh_toan)
         VALUES ($1, $2, $3, 'da_thanh_toan', NOW(), NOW(), $4, $5)
         RETURNING id`,
        [booking_id, soTienThanhToan, phuong_thuc_thanh_toan, discount_percent, loai_thanh_toan]
      );

      // Cập nhật trạng thái của đơn đặt phòng thẳng lên 'da_check_out'
      await client.query(
        `UPDATE dat_phong SET trang_thai = 'da_check_out' WHERE id = $1`,
        [booking_id]
      );

      await client.query('COMMIT');
      transactionStarted = false;

      return res.json({
        success: true,
        message: 'Xác nhận tất toán 70% qua mã QR tại quầy thành công! Đã hoàn tất thủ tục check-out.',
        payment_id: paymentResult.rows[0].id,
      });
    }

    // ==========================================
    // NHÁNH XỬ LÝ 2: THANH TOÁN TRỰC TUYẾN QUA CỔNG STRIPE
    // ==========================================
    // Tạo bản ghi thanh toán tạm thời ở trạng thái 'dang_xu_ly'
    const paymentResult = await client.query(
      `INSERT INTO thanh_toan
       (booking_id, so_tien, phuong_thuc_thanh_toan, trang_thai, thoi_gian_tao, giam_gia_percent, loai_thanh_toan)
       VALUES ($1, $2, $3, 'dang_xu_ly', NOW(), $4, $5)
       RETURNING id, so_tien`,
      [booking_id, soTienThanhToan, phuong_thuc_thanh_toan, discount_percent, loai_thanh_toan]
    );
    const payment = paymentResult.rows[0];

    // Gọi API Stripe Checkout Session để sinh liên kết thanh toán quốc tế
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: { name: moTaHoadon },
            unit_amount: Math.round(payment.so_tien / 250), // Tỷ giá quy đổi VND -> USD giả định
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      metadata: { 
        payment_id: String(payment.id), 
        booking_id: String(booking_id),
        loai_thanh_toan: loai_thanh_toan 
      },
      success_url: `http://127.0.0.1:5500/hotel-demo/user/payments.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `http://127.0.0.1:5500/hotel-demo/user/payments.html?status=cancel&payment_id=${payment.id}`,
    });

    // Lưu mã `stripe_session_id` để đối chiếu Webhook sau này
    await client.query(
      `UPDATE thanh_toan SET stripe_session_id = $1 WHERE id = $2`,
      [session.id, payment.id]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    return res.json({
      success: true,
      payment_id: payment.id,
      session_id: session.id,
      payment_url: session.url, // Trả link về để Frontend redirect sang trang Stripe
    });

  } catch (err) {
    if (transactionStarted) {
      try { await client.query('ROLLBACK'); } catch (e) { /* no-op */ }
    }
    console.error('Lỗi nghiêm trọng tại hàm thanhToan:', err);
    return res.status(500).json({ success: false, error: err.message });
  } finally {
    client.release();
  }
};

/**
 * API Nhận thông báo bất đồng bộ kết quả từ Stripe (Stripe Webhook)
 */
const handleStripeWebhook = async (req, res) => {
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const sig = req.headers['stripe-signature'];

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook lỗi xác thực chữ ký signature:', err.message);
    return res.status(400).send();
  }

  console.log('[STRIPE WEBHOOK EVENT DETECTED]:', event.type);

  // Chỉ xử lý sự kiện khi phiên thanh toán trên cổng Stripe hoàn thành thành công
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const session_id = session.id;
    const metadataPaymentId = Number.parseInt(session.metadata?.payment_id, 10);
    const payment_id = Number.isInteger(metadataPaymentId) ? metadataPaymentId : null;

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Tìm kiếm hóa đơn lưu trữ tương thích trong cơ sở dữ liệu
      const result = await client.query(
        `SELECT id, booking_id, trang_thai, loai_thanh_toan 
         FROM thanh_toan 
         WHERE stripe_session_id = $1 OR ($2::int IS NOT NULL AND id = $2) 
         FOR UPDATE`,
        [session_id, payment_id]
      );

      if (result.rows.length === 0) {
        console.warn('[STRIPE WEBHOOK] Không tìm thấy bản ghi hóa đơn tương ứng với Session ID:', session_id);
        await client.query('ROLLBACK');
        return res.json({ received: true });
      }

      const payment = result.rows[0];

      // Đảm bảo tính Idempotency (Tránh xử lý lặp lại sự kiện nếu Stripe gửi trùng)
      if (payment.trang_thai === 'da_thanh_toan') {
        await client.query('ROLLBACK');
        return res.json({ received: true });
      }

      // 1. Cập nhật bản ghi thanh toán sang thành công
      await client.query(
        `UPDATE thanh_toan
         SET trang_thai = 'da_thanh_toan', thoi_gian_thanh_toan = NOW()
         WHERE id = $1`,
         [payment.id]
      );

      // 2. Chuyển đổi trạng thái đặt phòng tương thích dựa trên thông tin Metadata đợt nạp tiền
      let trangThaiMoiBooking = 'cho_xac_nhan';
      
      if (payment.loai_thanh_toan === 'dat_coc_30') {
        trangThaiMoiBooking = 'da_dat_coc';     // Đã cọc thành công 30% -> Chờ Admin làm thủ tục check-in khi đến
      } else if (payment.loai_thanh_toan === 'thanh_toan_70') {
        trangThaiMoiBooking = 'da_check_out';    // Đã trả nốt 70% online -> Hoàn tất quy trình check-out
      }

      await client.query(
        `UPDATE dat_phong SET trang_thai = $1 WHERE id = $2`,
        [trangThaiMoiBooking, payment.booking_id]
      );

      await client.query('COMMIT');
      console.log(`✅ [${payment.loai_thanh_toan.toUpperCase()}] Xử lý tự động hóa đơn trực tuyến thành công! Session ID: ${session_id}`);

    } catch (err) {
      await client.query('ROLLBACK');
      console.error('[STRIPE WEBHOOK ERROR] Lỗi tương tác DB:', err);
      return res.status(500).json({ received: false });
    } finally {
      client.release();
    }
  }

  res.json({ received: true });
};

/**
 * Lấy lịch sử tất cả các đợt thanh toán của User hiện tại
 */
const layLichSuThanhToan = async (req, res) => {
  try {
    const user_id = req.user.id;
    const result = await pool.query(
      `SELECT tt.id, tt.booking_id, tt.so_tien, tt.phuong_thuc_thanh_toan,
              tt.trang_thai, tt.loai_thanh_toan, tt.thoi_gian_tao, tt.thoi_gian_thanh_toan,
              dp.ngay_nhan, dp.ngay_tra, p.ten_phong
       FROM thanh_toan tt
       JOIN dat_phong dp ON tt.booking_id = dp.id
       JOIN phong p ON dp.phong_id = p.id
       WHERE dp.nguoi_dung_id = $1
       ORDER BY tt.thoi_gian_tao DESC`,
      [user_id]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error('Lỗi lấy lịch sử thanh toán:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Lấy chi tiết một bản ghi hóa đơn
 */
const layChiTietThanhToan = async (req, res) => {
  try {
    const { id } = req.params;
    const user_id = req.user.id;
    const result = await pool.query(
      `SELECT tt.id, tt.booking_id, tt.so_tien, tt.phuong_thuc_thanh_toan,
              tt.trang_thai, tt.loai_thanh_toan, tt.thoi_gian_tao, tt.thoi_gian_thanh_toan,
              dp.ngay_nhan, dp.ngay_tra, p.ten_phong, p.gia
       FROM thanh_toan tt
       JOIN dat_phong dp ON tt.booking_id = dp.id
       JOIN phong p ON dp.phong_id = p.id
       WHERE tt.id = $1 AND dp.nguoi_dung_id = $2`,
      [id, user_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy hóa đơn giao dịch được yêu cầu' });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Lấy toàn bộ danh sách hóa đơn hệ thống (Chỉ dành cho Admin quản lý)
 */
const layTatCaThanhToan = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT tt.id, tt.booking_id, tt.so_tien, tt.phuong_thuc_thanh_toan,
              tt.trang_thai, tt.loai_thanh_toan, tt.thoi_gian_tao, tt.thoi_gian_thanh_toan,
              dp.ngay_nhan, dp.ngay_tra, p.ten_phong, u.ten as ten_khach_hang
       FROM thanh_toan tt
       JOIN dat_phong dp ON tt.booking_id = dp.id
       JOIN phong p ON dp.phong_id = p.id
       JOIN nguoi_dung u ON dp.nguoi_dung_id = u.id
       ORDER BY tt.thoi_gian_tao DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * API Cập nhật thủ công trạng thái hóa đơn (Admin dùng cho quản trị sự cố nếu có)
 */
const capNhatThanhToan = async (req, res) => {
  try {
    const { id } = req.params;
    const { trang_thai } = req.body;
    const validStatus = ['dang_xu_ly', 'da_thanh_toan', 'that_bai'];
    if (!validStatus.includes(trang_thai)) {
      return res.status(400).json({ success: false, message: 'Trạng thái cập nhật không hợp lệ' });
    }
    const result = await pool.query(
      `UPDATE thanh_toan SET trang_thai = $1, thoi_gian_cap_nhat = NOW() WHERE id = $2 RETURNING *`,
      [trang_thai, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy thông tin hóa đơn cần sửa' });
    }
    res.json({ success: true, message: 'Cập nhật trạng thái thành công', data: result.rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

/**
 * Thống kê doanh thu đồ án (Hệ thống tự động cộng gộp cả tiền từ Stripe và tiền Quét QR tại quầy)
 */
const thongKeDoanhThu = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT trang_thai, COUNT(*) as so_lan, SUM(so_tien) as tong_tien
       FROM thanh_toan WHERE trang_thai = 'da_thanh_toan' GROUP BY trang_thai`
    );
    const revenueByDate = await pool.query(
      `SELECT DATE(thoi_gian_thanh_toan) as ngay, SUM(so_tien) as tong_tien
       FROM thanh_toan WHERE trang_thai = 'da_thanh_toan'
       GROUP BY DATE(thoi_gian_thanh_toan)
       ORDER BY ngay DESC LIMIT 30`
    );
    res.json({
      success: true,
      summary: result.rows,
      daily_revenue: revenueByDate.rows,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

module.exports = {
  thanhToan,
  handleStripeWebhook,
  layLichSuThanhToan,
  layChiTietThanhToan,
  layTatCaThanhToan,
  capNhatThanhToan,
  thongKeDoanhThu,
};