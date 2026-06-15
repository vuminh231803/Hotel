const pool = require('../config/database');

/**
 * Tạo một đơn đặt phòng mới
 * Kiểm tra tính khả dụng của phòng, quyền đặt phòng VIP, và tạo booking
 * @param {Object} req - Request object chứa phong_id, ngay_nhan, ngay_tra
 * @param {Object} res - Response object
 */
const datPhong = async (req, res) => {
  const client = await pool.connect();
  try {
    // Lấy thông tin từ request body
    const { phong_id, ngay_nhan, ngay_tra } = req.body;

    // Kiểm tra thông tin bắt buộc
    if (!phong_id || !ngay_nhan || !ngay_tra) {
      return res.status(400).json({ 
        success: false, 
        message: 'Thiếu thông tin đặt phòng: phong_id, ngay_nhan, ngay_tra' 
      });
    }

    // Kiểm tra ngày trả phải sau ngày nhận
    if (new Date(ngay_tra) <= new Date(ngay_nhan)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Ngày trả phải sau ngày nhận' 
      });
    }

    // Kiểm tra ngày nhận không quá xa trong quá khứ (không đặt ngày trong quá khứ)
    // So sánh chỉ phần ngày để cho phép đặt cùng ngày
    const ngayNhanDate = new Date(ngay_nhan);
    const today = new Date();
    ngayNhanDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    if (ngayNhanDate < today) {
      return res.status(400).json({ 
        success: false, 
        message: 'Ngày nhận phải là ngày hiện tại hoặc tương lai' 
      });
    }

    // Bắt đầu giao dịch (transaction) để đảm bảo tính nhất quán dữ liệu
    await client.query('BEGIN');

    // Kiểm tra phòng tồn tại và lấy thông tin loại phòng
    const roomResult = await client.query(
      'SELECT loai FROM phong WHERE id = $1', 
      [phong_id]
    );
    if (roomResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy phòng' 
      });
    }

    const { loai } = roomResult.rows[0];

    // Kiểm tra quyền đặt phòng VIP - chỉ thành viên VIP mới được đặt phòng loại vip
    if (loai === 'vip' && req.user.hang_thanh_vien !== 'vip') {
      await client.query('ROLLBACK');
      return res.status(403).json({ 
        success: false, 
        message: 'Chỉ thành viên VIP mới được đặt phòng VIP' 
      });
    }
    
    // Kiểm tra giới hạn số phòng đặt
    const currentBookingsResult = await client.query(
      `SELECT COUNT(*) as count FROM dat_phong 
       WHERE nguoi_dung_id = $1 
       AND trang_thai NOT IN ('da_huy', 'hoan_thanh')
       AND ngay_tra > NOW()`,
      [req.user.id]
    );
    const currentBookingsCount = parseInt(currentBookingsResult.rows[0].count);
    const maxBookingsForUser = req.user.hang_thanh_vien === 'vip' ? 5 : 2;
    
    if (currentBookingsCount >= maxBookingsForUser) {
      await client.query('ROLLBACK');
      return res.status(400).json({ 
        success: false, 
        message: `Bạn đã đạt giới hạn đặt phòng (${maxBookingsForUser}). Hoàn thành hoặc hủy phòng cũ để đặt phòng mới.` 
      });
    }

    // Kiểm tra phòng có bị trùng lịch không
    // Truy vấn tìm các booking khác mà phòng này bị occupied trong khoảng thời gian yêu cầu
    const overlapResult = await client.query(`
      SELECT id FROM dat_phong 
      WHERE phong_id = $1 
        AND trang_thai NOT IN ('da_huy', 'hoan_thanh')
        AND ngay_nhan <= $3 
        AND ngay_tra >= $2
    `, [phong_id, ngay_nhan, ngay_tra]);

    if (overlapResult.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ 
        success: false, 
        message: 'Phòng đã được đặt trong khoảng thời gian này' 
      });
    }

    // Tính thời gian hết hạn giữ phòng
    // User thường: 15 phút, VIP: 60 phút
    const hoaDonExpireMinutes = req.user.hang_thanh_vien === 'vip' ? 60 : 15;
    const expireTime = new Date(Date.now() + hoaDonExpireMinutes * 60000);
    
    // Tạo booking với trạng thái "chờ xác nhận"
    const bookingResult = await client.query(`
      INSERT INTO dat_phong (nguoi_dung_id, phong_id, ngay_nhan, ngay_tra, trang_thai, thoi_gian_het_han)
      VALUES ($1, $2, $3, $4, 'cho_xac_nhan', $5)
      RETURNING id, ngay_tao, thoi_gian_het_han
    `, [req.user.id, phong_id, ngay_nhan, ngay_tra, expireTime]);

    // Commit transaction - lưu thay đổi vào database
    await client.query('COMMIT');

    // Trả về response thành công
    res.status(201).json({ 
      success: true, 
      message: 'Đặt phòng thành công, vui lòng thanh toán tiền cọc', 
      booking_id: bookingResult.rows[0].id,
      ngay_tao: bookingResult.rows[0].ngay_tao,
      thoi_gian_het_han: bookingResult.rows[0].thoi_gian_het_han,
      thong_bao: `Bạn có ${hoaDonExpireMinutes} phút để thanh toán tiền cọc phòng, sau đó đơn sẽ tự động hủy nếu chưa thanh toán`
    });

  } catch (err) {
    // Nếu có lỗi, hoàn tất transaction (ROLLBACK)
    await client.query('ROLLBACK');
    console.error('Lỗi khi đặt phòng:', err.message);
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
 * Hủy một đơn đặt phòng
 * Chỉ cho phép hủy booking của user hiện tại và khi booking chưa được check-in
 * @param {Object} req - Request object chứa booking id
 * @param {Object} res - Response object
 */
const huyDatPhong = async (req, res) => {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const { id } = req.params; // Lấy booking id từ URL params
    const user_id = req.user.id; // Lấy user_id từ token JWT

    await client.query('BEGIN');
    transactionStarted = true;

    // 1. Kiểm tra booking tồn tại, thuộc về user và thực hiện khóa dòng (FOR UPDATE) để bảo mật
    const bookingCheck = await client.query(
      `SELECT trang_thai FROM dat_phong WHERE id = $1 AND nguoi_dung_id = $2 FOR UPDATE`,
      [id, user_id]
    );

    // Nếu booking không tồn tại hoặc không thuộc user, từ chối
    if (bookingCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ 
        success: false, 
        message: 'Không tìm thấy đơn đặt phòng hoặc bạn không có quyền hủy đơn này' 
      });
    }

    const trangThai = bookingCheck.rows[0].trang_thai;

    // 2. Kiểm tra ràng buộc trạng thái - Không thể hủy nếu đã check-in, đã checkout hoặc đã hủy trước đó
    // (Cập nhật các trạng thái mới: 'da_check_in', 'da_check_out', 'hoan_thanh', 'dang_o')
    if (['da_check_in', 'da_check_out', 'hoan_thanh', 'dang_o', 'da_huy'].includes(trangThai)) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(400).json({ 
        success: false, 
        message: `Không thể hủy đơn đặt phòng đang ở trạng thái: ${trangThai}` 
      });
    }

    let messagePhanHoi = 'Hủy đặt phòng thành công.';

    // 3. Nghiệp vụ Đồ Án: Xử lý phạt tịch thu tiền cọc nếu đơn phòng đã cọc thành công 30%
    if (trangThai === 'da_dat_coc') {
      // Cập nhật thông tin ghi chú hóa đơn cọc trong DB để phục vụ kế toán, thống kê
      await client.query(
        `UPDATE thanh_toan 
         SET ghi_chu = 'Khách chủ động hủy phòng - Tịch thu 30% tiền cọc giữ phòng theo quy định' 
         WHERE booking_id = $1 AND loai_thanh_toan = 'dat_coc_30'`,
        [id]
      );
      
      messagePhanHoi = 'Hủy đặt phòng thành công. Khoản thanh toán đặt cọc đợt 1 (30%) không được hoàn lại theo quy định của khách sạn!';
    }

    // 4. Cập nhật trạng thái booking thành "đã hủy"
    await client.query(
      `UPDATE dat_phong 
       SET trang_thai = 'da_huy', ngay_cap_nhat = NOW() 
       WHERE id = $1 AND nguoi_dung_id = $2`,
      [id, user_id]
    );

    await client.query('COMMIT');
    transactionStarted = false;

    res.json({ 
      success: true, 
      message: messagePhanHoi 
    });

  } catch (err) {
    if (transactionStarted) {
      try { await client.query('ROLLBACK'); } catch (e) { /* no-op */ }
    }
    console.error('Lỗi khi hủy đặt phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  } finally {
    client.release();
  }
};


/**
 * Lấy danh sách các đơn đặt phòng của user hiện tại
 * Sắp xếp theo thời gian tạo mới nhất trước
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layDatPhongCuaToi = async (req, res) => {
  try {
    const user_id = req.user.id; // Lấy user_id từ token JWT

    // Truy vấn lấy tất cả booking của user với thông tin chi tiết phòng
    const result = await pool.query(
      `SELECT dp.id, dp.phong_id, dp.ngay_nhan, dp.ngay_tra, dp.trang_thai, 
              dp.ngay_tao, p.ten_phong, p.gia, p.loai 
       FROM dat_phong dp 
       JOIN phong p ON dp.phong_id = p.id 
       WHERE dp.nguoi_dung_id = $1 
       ORDER BY dp.ngay_tao DESC`,
      [user_id]
    );

    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    console.error('Lỗi khi lấy lịch sử đặt phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

/**
 * Lấy tất cả đơn đặt phòng (dành cho debug/admin)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const layTatCaDatPhong = async (req, res) => {
  try {
    // Truy vấn lấy tất cả booking với thông tin chi tiết
    const result = await pool.query(`
      SELECT dp.id, dp.nguoi_dung_id, dp.phong_id, dp.ngay_nhan, dp.ngay_tra, 
             dp.trang_thai, dp.ngay_tao, p.ten_phong, p.gia, p.loai,
             u.email, u.ten
      FROM dat_phong dp 
      JOIN phong p ON dp.phong_id = p.id 
      JOIN nguoi_dung u ON dp.nguoi_dung_id = u.id
      ORDER BY dp.ngay_tao DESC
    `);

    res.json({ 
      success: true, 
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    console.error('Lỗi khi lấy danh sách đặt phòng:', err.message);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
};

// Xuất các hàm để sử dụng trong routes
module.exports = { datPhong, huyDatPhong, layDatPhongCuaToi, layTatCaDatPhong };