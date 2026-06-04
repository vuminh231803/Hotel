# 🚀 Database Setup Guide

## Để sử dụng Payment API, bạn cần chạy SQL sau trong PostgreSQL:

### 1. Thêm cột cho VIP Features (BẮTBUỘC - chạy trước)

```sql
-- Thêm cột loai_phong vào bảng phong (phân loại phòng)
ALTER TABLE phong ADD COLUMN IF NOT EXISTS loai_phong VARCHAR(50) DEFAULT 'thuong';

-- Thêm cột thoi_gian_het_han vào bảng dat_phong (thời gian hết hạn thanh toán)
ALTER TABLE dat_phong ADD COLUMN IF NOT EXISTS thoi_gian_het_han TIMESTAMP;

-- Thêm cột giam_gia_percent vào bảng thanh_toan (% giảm giá VIP)
ALTER TABLE thanh_toan ADD COLUMN IF NOT EXISTS giam_gia_percent INT DEFAULT 0;

-- Thêm cột ngay_cap_nhat vào bảng dat_phong (cập nhật lần cuối)
ALTER TABLE dat_phong ADD COLUMN IF NOT EXISTS ngay_cap_nhat TIMESTAMP;
```

### 2. Cập nhật dữ liệu phòng (giả sử table phong đã tồn tại)

```sql
-- Cập nhật các phòng hiện tại thành "thuong" nếu chưa có loai_phong
UPDATE phong SET loai_phong = 'thuong' WHERE loai_phong IS NULL;

-- Thêm một số phòng cao cấp mẫu
INSERT INTO phong (ten_phong, gia, loai, loai_phong)
VALUES 
  ('Suite Deluxe', 5000000, 'vip', 'cao_cap'),
  ('Presidential Suite', 8000000, 'vip', 'cao_cap'),
  ('Luxury Room', 4000000, 'deluxe', 'cao_cap')
ON CONFLICT (id) DO NOTHING;
```

### 3. Tạo bảng `thanh_toan` (Nếu chưa tạo)

```sql
-- Tạo bảng thanh toán
CREATE TABLE IF NOT EXISTS thanh_toan (
  id SERIAL PRIMARY KEY,
  booking_id INT NOT NULL UNIQUE,
  so_tien DECIMAL(10, 2) NOT NULL,
  phuong_thuc_thanh_toan VARCHAR(50) NOT NULL,
  trang_thai VARCHAR(50) NOT NULL DEFAULT 'dang_xu_ly',
  thoi_gian_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  thoi_gian_thanh_toan TIMESTAMP,
  thoi_gian_cap_nhat TIMESTAMP,
  giam_gia_percent INT DEFAULT 0,
  FOREIGN KEY (booking_id) REFERENCES dat_phong(id) ON DELETE CASCADE
);

-- Tạo index để tối ưu hóa tìm kiếm
CREATE INDEX idx_thanh_toan_booking_id ON thanh_toan(booking_id);
CREATE INDEX idx_thanh_toan_trang_thai ON thanh_toan(trang_thai);
CREATE INDEX idx_thanh_toan_thoi_gian_tao ON thanh_toan(thoi_gian_tao);
```

### 4. Kiểm Tra Bảng `dat_phong` Đã Có `ngay_tao` Chưa

```sql
-- Nếu bảng dat_phong chưa có cột ngay_tao, thêm nó
ALTER TABLE dat_phong ADD COLUMN IF NOT EXISTS ngay_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
```

```sql
-- Kiểm tra bảng nguoi_dung
SELECT * FROM nguoi_dung LIMIT 1;

-- Kiểm tra bảng phong
SELECT * FROM phong LIMIT 1;

-- Kiểm tra bảng dat_phong
SELECT * FROM dat_phong LIMIT 1;

-- Kiểm tra bảng danh_gia (nếu tồn tại)
SELECT * FROM danh_gia LIMIT 1;
```

---

## 📋 Schema Chi Tiết

### Bảng `thanh_toan`

| Column | Type | Constraint | Description |
|--------|------|-----------|-------------|
| id | SERIAL | PRIMARY KEY | ID thanh toán |
| booking_id | INT | UNIQUE, FOREIGN KEY | ID booking (từ bảng dat_phong) |
| so_tien | DECIMAL(10,2) | NOT NULL | Số tiền thanh toán |
| phuong_thuc_thanh_toan | VARCHAR(50) | NOT NULL | Phương thức: the_credit, the_debit, vi_dien_tu, chuyen_khoan |
| trang_thai | VARCHAR(50) | DEFAULT 'dang_xu_ly' | Trạng thái: dang_xu_ly, da_thanh_toan, that_bai, da_huy |
| thoi_gian_tao | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP | Lúc tạo thanh toán |
| thoi_gian_thanh_toan | TIMESTAMP | NULL | Lúc thanh toán thành công |
| thoi_gian_cap_nhat | TIMESTAMP | NULL | Lúc cập nhật lần cuối |
| giam_gia_percent | INT | DEFAULT 0 | % giảm giá (VIP = 10%, User thường = 0%) |

### Bảng `phong` (cập nhật)

| Column | Type | Description |
|--------|------|-------------|
| loai_phong | VARCHAR(50) | Loại phòng: `thuong` hoặc `cao_cap` (Suite, Presidential, Luxury) |

### Bảng `dat_phong` (cập nhật)

| Column | Type | Description |
|--------|------|-------------|
| thoi_gian_het_han | TIMESTAMP | Thời gian hết hạn thanh toán (User thường: 15p, VIP: 60p) |
| ngay_cap_nhat | TIMESTAMP | Lúc cập nhật lần cuối |

---

## 🎯 VIP Features

### 1️⃣ Ưu tiên đặt phòng cao cấp
- Chỉ **User VIP** mới xem & đặt phòng cao cấp (Suite, Presidential, Luxury)
- User thường chỉ xem phòng thường
- Kiểm tra qua `phong.loai_phong = 'cao_cap'` và `user.hang_thanh_vien = 'vip'`

### 2️⃣ Giảm giá khi thanh toán
- **VIP**: Giảm **10%** từ tổng tiền
- Áp dụng trong `paymentcontroller.js` khi xử lý thanh toán
- Lưu `giam_gia_percent` trong bảng `thanh_toan`

### 3️⃣ Thời gian giữ phòng (Booking Expiry)
- **User thường**: Giữ phòng **15 phút** → auto hủy nếu chưa thanh toán
- **User VIP**: Giữ phòng **60 phút** → auto hủy nếu chưa thanh toán
- Lưu `thoi_gian_het_han` khi tạo booking
- Job `autoCancelExpiredBookings.js` chạy mỗi 5 phút để kiểm tra & hủy

### 4️⃣ Ưu tiên hỗ trợ
- VIP có mức độ ưu tiên cao hơn khi xử lý yêu cầu
- (Có thể mở rộng với ticket system & priority queue)

### 5️⃣ Giới hạn số phòng đặt
- **User thường**: Max **2 phòng** (booking chưa hoàn thành)
- **User VIP**: Max **5 phòng** (booking chưa hoàn thành)
- Kiểm tra trong `datphongcontroller.js` khi tạo booking mới

---
## 🔧 Cấu Hình Environment

Tạo hoặc cập nhật file `.env`:

```env
# Database Configuration
DB_USER=postgres
DB_HOST=localhost
DB_PORT=5432
DB_NAME=khachsan
DB_PASSWORD=your_password

# Server Configuration
PORT=3002

# JWT Secret (Dùng cho authentication)
JWT_SECRET=your_secret_key_here_change_this_for_production

# (Optional) Payment Gateway Configuration
# STRIPE_SECRET_KEY=sk_test_...
# STRIPE_PUBLISHABLE_KEY=pk_test_...
```

---

## ✅ Checklist Setup

- [ ] PostgreSQL đã được cài đặt và chạy
- [ ] Database `khachsan` đã được tạo
- [ ] Chạy SQL thêm cột VIP Features (loai_phong, thoi_gian_het_han, giam_gia_percent)
- [ ] Chạy SQL tạo bảng `thanh_toan`
- [ ] Kiểm tra các bảng hiện tại tồn tại
- [ ] File `.env` đã được cấu hình
- [ ] Dependencies đã được cài đặt (`npm install`)
- [ ] Server đã khởi động (`npm start`)
- [ ] Job auto-cancel booking đang chạy (kiểm tra logs)
- [ ] Test API endpoints
---

## 🧪 Test Endpoints

### Sử dụng Postman hoặc cURL:

#### 1. Đăng Ký
```bash
curl -X POST http://localhost:3002/api/auth/dang-ky \
  -H "Content-Type: application/json" \
  -d '{
    "ten": "Nguyễn Văn A",
    "email": "test@example.com",
    "mat_khau": "password123"
  }'
```

#### 2. Đăng Nhập (Lấy Token)
```bash
curl -X POST http://localhost:3002/api/auth/dang-nhap \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "mat_khau": "password123"
  }'
```

Lưu token từ response

#### 3. Lấy Danh Sách Phòng
```bash
curl -X GET http://localhost:3002/api/phong
```

#### 4. Lấy Phòng Trống
```bash
curl -X GET "http://localhost:3002/api/phong/phong-trong?ngay_nhan=2024-12-20&ngay_tra=2024-12-22"
```

#### 5. Đặt Phòng
```bash
curl -X POST http://localhost:3002/api/dat-phong \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "phong_id": 1,
    "ngay_nhan": "2024-12-20",
    "ngay_tra": "2024-12-22"
  }'
```

Lưu booking_id từ response

#### 6. Thanh Toán (NEW)
```bash
curl -X POST http://localhost:3002/api/thanh-toan/thanh-toan \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "booking_id": 1,
    "phuong_thuc_thanh_toan": "the_credit"
  }'
```

#### 7. Lấy Lịch Sử Thanh Toán
```bash
curl -X GET http://localhost:3002/api/thanh-toan/lich-su \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

## 🎭 Test VIP Features

### Yêu cầu: Tạo 2 tài khoản (1 thường, 1 VIP)

#### 1. Nâng cấp User lên VIP (Admin only)
```bash
curl -X PUT http://localhost:3002/api/admin/len-vip/1 \
  -H "Authorization: Bearer ADMIN_TOKEN"
```

#### 2. Test Xem Phòng (User Thường vs VIP)

**User Thường** - Không xem phòng cao cấp:
```bash
curl -X GET http://localhost:3002/api/phong \
  -H "Authorization: Bearer USER_NORMAL_TOKEN"
```
Response: Chỉ hiển thị phòng thường, không có Suite/Presidential

**User VIP** - Xem được phòng cao cấp:
```bash
curl -X GET http://localhost:3002/api/phong \
  -H "Authorization: Bearer VIP_TOKEN"
```
Response: Hiển thị cả phòng thường và cao cấp, có `"is_vip": true`

#### 3. Test Đặt Phòng (Limit + Expiry)

**User Thường** - Giữ phòng 15 phút:
```bash
curl -X POST http://localhost:3002/api/dat-phong \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer USER_NORMAL_TOKEN" \
  -d '{
    "phong_id": 1,
    "ngay_nhan": "2024-12-20T10:00:00",
    "ngay_tra": "2024-12-22T10:00:00"
  }'
```
Response có `"thong_bao": "Bạn có 15 phút để thanh toán..."`

**User VIP** - Giữ phòng 60 phút:
```bash
curl -X POST http://localhost:3002/api/dat-phong \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer VIP_TOKEN" \
  -d '{
    "phong_id": 2,
    "ngay_nhan": "2024-12-20T10:00:00",
    "ngay_tra": "2024-12-22T10:00:00"
  }'
```
Response có `"thong_bao": "Bạn có 60 phút để thanh toán..."`

#### 4. Test Giới Hạn Booking
- User thường max 2 phòng → booking thứ 3 bị từ chối
- User VIP max 5 phòng → booking thứ 6 bị từ chối

#### 5. Test Giảm Giá VIP

**User Thường** - Thanh toán không giảm giá:
```bash
curl -X POST http://localhost:3002/api/thanh-toan/thanh-toan \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer USER_NORMAL_TOKEN" \
  -d '{
    "booking_id": 1,
    "phuong_thuc_thanh_toan": "the_credit"
  }'
```
Response: `"giam_gia_percent": 0`

**User VIP** - Thanh toán giảm 10%:
```bash
curl -X POST http://localhost:3002/api/thanh-toan/thanh-toan \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer VIP_TOKEN" \
  -d '{
    "booking_id": 2,
    "phuong_thuc_thanh_toan": "the_credit"
  }'
```
Response: `"giam_gia_percent": 10`, `"ghi_chu": "Áp dụng giảm 10% cho thành viên VIP"`

#### 6. Test Auto-Cancel Expired Bookings
- Chờ 15-60 phút (tuỳ user type)
- Kiểm tra logs server: `🔴 Hủy booking ID #... - Quá hạn`
- Query DB: `SELECT trang_thai FROM dat_phong WHERE id = 1;` → `'da_huy'`

---
### 1. Lỗi: "relation 'thanh_toan' does not exist"
**Giải pháp**: Chạy SQL tạo bảng `thanh_toan` ở trên

### 2. Lỗi: "duplicate key value violates unique constraint"
**Giải pháp**: Mỗi booking chỉ có thể có một thanh toán. Kiểm tra booking đã có thanh toán rồi không

### 3. Lỗi: "Invalid database URL"
**Giải pháp**: Kiểm tra file `.env`, đảm bảo kết nối database đúng

### 4. Lỗi: "Token is not valid"
**Giải pháp**: Token có thể hết hạn (7 ngày) hoặc sai JWT_SECRET trong .env

### 5. Payment luôn thất bại
**Giải pháp**: Hiện tại logic thanh toán được mô phỏng (90% thành công). Hãy thử lại vài lần hoặc tích hợp gateway thanh toán thực tế (Stripe, PayPal, etc.)

---

## 🔐 Security Notes

1. **Mã hóa password**: Luôn sử dụng bcrypt
2. **JWT Secret**: Đổi `JWT_SECRET` trong production
3. **HTTPS**: Sử dụng HTTPS cho production
4. **SQL Injection**: Code đã sử dụng parameterized queries (an toàn)
5. **CORS**: Cấu hình CORS cho frontend của bạn

---

## 📚 Thêm Tài Liệu

- [Express.js Documentation](https://expressjs.com)
- [PostgreSQL Documentation](https://www.postgresql.org/docs)
- [JWT.io](https://jwt.io)
- [Bcrypt Documentation](https://github.com/dcodeIO/bcrypt.js)

---

## 📞 Hỗ Trợ

Nếu gặp vấn đề, hãy:
1. Kiểm tra logs trong console
2. Đảm bảo database đang chạy
3. Xác nhận các bảng đã được tạo
4. Kiểm tra biến môi trường
