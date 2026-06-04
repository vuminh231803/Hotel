# 📘 API Documentation & Payment System Setup

## 🎯 Tổng Quan Hệ Thống

Đây là một hệ thống quản lý đặt phòng khách sạn hoàn chỉnh bao gồm:
- **Xác thực**: Đăng ký, đăng nhập
- **Quản lý phòng**: CRUD phòng (chỉ admin)
- **Đặt phòng**: Tạo, xem, hủy booking
- **💳 Thanh toán**: Xử lý thanh toán (MỚI)
- **Đánh giá**: Đánh giá phòng
- **Admin**: Quản lý user, nâng cấp VIP, thống kê doanh thu

---

## 🗄️ Database Schema

### Bảng `thanh_toan` (CẦN TẠOMỚI)

```sql
CREATE TABLE thanh_toan (
  id SERIAL PRIMARY KEY,
  booking_id INT NOT NULL,
  so_tien DECIMAL(10, 2) NOT NULL,
  phuong_thuc_thanh_toan VARCHAR(50) NOT NULL, -- 'the_credit', 'the_debit', 'vi_dien_tu', 'chuyen_khoan'
  trang_thai VARCHAR(50) NOT NULL DEFAULT 'dang_xu_ly', -- 'dang_xu_ly', 'da_thanh_toan', 'that_bai', 'da_huy'
  thoi_gian_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  thoi_gian_thanh_toan TIMESTAMP,
  thoi_gian_cap_nhat TIMESTAMP,
  FOREIGN KEY (booking_id) REFERENCES dat_phong(id)
);
```

### Các Bảng Hiện Tại

```sql
-- Người dùng
CREATE TABLE nguoi_dung (
  id SERIAL PRIMARY KEY,
  ten VARCHAR(100) NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  mat_khau VARCHAR(255) NOT NULL,
  vai_tro VARCHAR(20) DEFAULT 'user', -- 'user', 'admin'
  hang_thanh_vien VARCHAR(20) DEFAULT 'thuong', -- 'thuong', 'vip'
  ngay_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Phòng
CREATE TABLE phong (
  id SERIAL PRIMARY KEY,
  ten_phong VARCHAR(100) NOT NULL,
  gia DECIMAL(10, 2) NOT NULL,
  loai VARCHAR(50) NOT NULL, -- 'thuong', 'deluxe', 'vip'
  ngay_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Đặt phòng
CREATE TABLE dat_phong (
  id SERIAL PRIMARY KEY,
  nguoi_dung_id INT NOT NULL,
  phong_id INT NOT NULL,
  ngay_nhan DATE NOT NULL,
  ngay_tra DATE NOT NULL,
  trang_thai VARCHAR(50) DEFAULT 'cho_xac_nhan', -- 'cho_xac_nhan', 'da_xac_nhan', 'dang_o', 'da_huy'
  ngay_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (nguoi_dung_id) REFERENCES nguoi_dung(id),
  FOREIGN KEY (phong_id) REFERENCES phong(id)
);

-- Đánh giá
CREATE TABLE danh_gia (
  id SERIAL PRIMARY KEY,
  nguoi_dung_id INT NOT NULL,
  phong_id INT NOT NULL,
  so_sao INT NOT NULL, -- 1-5
  binh_luan TEXT,
  ngay_tao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (nguoi_dung_id) REFERENCES nguoi_dung(id),
  FOREIGN KEY (phong_id) REFERENCES phong(id)
);
```

---

## 🔐 Authentication API

### 1. Đăng Ký
```
POST /api/auth/dang-ky
Content-Type: application/json

{
  "ten": "Nguyễn Văn A",
  "email": "user@example.com",
  "mat_khau": "password123"
}

Response 201:
{
  "success": true,
  "message": "Đăng ký thành công"
}
```

### 2. Đăng Nhập
```
POST /api/auth/dang-nhap
Content-Type: application/json

{
  "email": "user@example.com",
  "mat_khau": "password123"
}

Response 200:
{
  "success": true,
  "message": "Đăng nhập thành công",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "ten": "Nguyễn Văn A",
    "email": "user@example.com",
    "vai_tro": "user",
    "hang_thanh_vien": "thuong"
  }
}
```

### 3. Lấy Thông Tin Người Dùng
```
GET /api/auth/me
Authorization: Bearer <token>

Response 200:
{
  "success": true,
  "user": {
    "id": 1,
    "vai_tro": "user",
    "hang_thanh_vien": "thuong"
  }
}
```

---

## 🏨 Room Management API

### 1. Lấy Danh Sách Tất Cả Phòng
```
GET /api/phong

Response 200:
{
  "success": true,
  "data": [
    {
      "id": 1,
      "ten_phong": "Phòng 101",
      "gia": 500000,
      "loai": "thuong",
      "ngay_tao": "2024-01-01T10:00:00Z"
    }
  ],
  "count": 10
}
```

### 2. Lấy Phòng Trống
```
GET /api/phong/phong-trong?ngay_nhan=2024-12-20&ngay_tra=2024-12-22

Response 200:
{
  "success": true,
  "data": [
    { "id": 1, "ten_phong": "Phòng 101", "gia": 500000, "loai": "thuong" }
  ],
  "count": 5
}
```

### 3. Thêm Phòng (Admin)
```
POST /api/phong
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "ten_phong": "Phòng 201",
  "gia": 750000,
  "loai": "deluxe"
}

Response 201:
{
  "success": true,
  "message": "Thêm phòng thành công",
  "data": { "id": 2, "ten_phong": "Phòng 201", ... }
}
```

### 4. Cập Nhật Phòng (Admin)
```
PUT /api/phong/1
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "ten_phong": "Phòng 101 - Updated",
  "gia": 550000,
  "loai": "deluxe"
}

Response 200:
{
  "success": true,
  "message": "Cập nhật phòng thành công",
  "data": { ... }
}
```

### 5. Xóa Phòng (Admin)
```
DELETE /api/phong/1
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "message": "Xóa phòng thành công"
}
```

---

## 📅 Booking API

### 1. Tạo Đơn Đặt Phòng
```
POST /api/dat-phong
Authorization: Bearer <user_token>
Content-Type: application/json

{
  "phong_id": 1,
  "ngay_nhan": "2024-12-20",
  "ngay_tra": "2024-12-22"
}

Response 201:
{
  "success": true,
  "message": "Đặt phòng thành công",
  "booking_id": 5,
  "ngay_tao": "2024-11-15T14:30:00Z"
}
```

### 2. Lấy Booking Của User
```
GET /api/dat-phong/cua-toi
Authorization: Bearer <user_token>

Response 200:
{
  "success": true,
  "data": [
    {
      "id": 5,
      "phong_id": 1,
      "ngay_nhan": "2024-12-20",
      "ngay_tra": "2024-12-22",
      "trang_thai": "cho_xac_nhan",
      "ten_phong": "Phòng 101",
      "gia": 500000,
      "loai": "thuong"
    }
  ],
  "count": 1
}
```

### 3. Hủy Đặt Phòng
```
DELETE /api/dat-phong/5
Authorization: Bearer <user_token>

Response 200:
{
  "success": true,
  "message": "Hủy đặt phòng thành công"
}
```

---

## 💳 Payment API (MỚI)

### 1. Thanh Toán Booking
```
POST /api/thanh-toan/thanh-toan
Authorization: Bearer <user_token>
Content-Type: application/json

{
  "booking_id": 5,
  "phuong_thuc_thanh_toan": "the_credit"
}

Phương Thức Thanh Toán Hợp Lệ:
- "the_credit": Thẻ tín dụng
- "the_debit": Thẻ ghi nợ
- "vi_dien_tu": Ví điện tử
- "chuyen_khoan": Chuyển khoản

Response 200 (Thành Công):
{
  "success": true,
  "message": "Thanh toán thành công",
  "payment_id": 15,
  "so_tien": 1000000,
  "trang_thai": "da_thanh_toan"
}

Response 400 (Thất Bại):
{
  "success": false,
  "message": "Thanh toán thất bại. Vui lòng thử lại",
  "payment_id": 15
}
```

### 2. Lấy Lịch Sử Thanh Toán
```
GET /api/thanh-toan/lich-su
Authorization: Bearer <user_token>

Response 200:
{
  "success": true,
  "data": [
    {
      "id": 15,
      "booking_id": 5,
      "so_tien": 1000000,
      "phuong_thuc_thanh_toan": "the_credit",
      "trang_thai": "da_thanh_toan",
      "thoi_gian_tao": "2024-11-15T15:00:00Z",
      "thoi_gian_thanh_toan": "2024-11-15T15:05:00Z",
      "ngay_nhan": "2024-12-20",
      "ngay_tra": "2024-12-22",
      "ten_phong": "Phòng 101"
    }
  ]
}
```

### 3. Chi Tiết Thanh Toán
```
GET /api/thanh-toan/15
Authorization: Bearer <user_token>

Response 200:
{
  "success": true,
  "data": {
    "id": 15,
    "booking_id": 5,
    "so_tien": 1000000,
    "phuong_thuc_thanh_toan": "the_credit",
    "trang_thai": "da_thanh_toan",
    "thoi_gian_tao": "2024-11-15T15:00:00Z",
    "thoi_gian_thanh_toan": "2024-11-15T15:05:00Z",
    "ngay_nhan": "2024-12-20",
    "ngay_tra": "2024-12-22",
    "ten_phong": "Phòng 101",
    "gia": 500000
  }
}
```

### 4. Hủy Thanh Toán
```
DELETE /api/thanh-toan/15
Authorization: Bearer <user_token>

Response 200:
{
  "success": true,
  "message": "Hủy thanh toán thành công"
}
```

### 5. Thống Kê Doanh Thu (Admin)
```
GET /api/thanh-toan/thong-ke/doanh-thu
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "summary": [
    {
      "trang_thai": "da_thanh_toan",
      "so_lan": 25,
      "tong_tien": "25000000"
    }
  ],
  "daily_revenue": [
    {
      "ngay": "2024-11-15",
      "tong_tien": "2500000"
    }
  ]
}
```

---

## ⭐ Review API

### 1. Đánh Giá Phòng
```
POST /api/danh-gia
Authorization: Bearer <user_token>
Content-Type: application/json

{
  "phong_id": 1,
  "so_sao": 5,
  "binh_luan": "Phòng sạch sẽ, thoáng mát, dịch vụ tốt!"
}

Response 201:
{
  "success": true,
  "message": "Đánh giá thành công",
  "data": {
    "id": 10,
    "so_sao": 5,
    "binh_luan": "Phòng sạch sẽ...",
    "ngay_tao": "2024-11-15T16:00:00Z"
  }
}
```

### 2. Lấy Đánh Giá Phòng
```
GET /api/danh-gia/phong/1

Response 200:
{
  "success": true,
  "data": [
    {
      "id": 10,
      "so_sao": 5,
      "binh_luan": "Phòng sạch sẽ...",
      "ngay_tao": "2024-11-15T16:00:00Z",
      "ten_nguoi_dung": "Nguyễn Văn A"
    }
  ],
  "count": 3
}
```

### 3. Lấy Tất Cả Đánh Giá (Admin)
```
GET /api/danh-gia
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "data": [ ... ],
  "count": 50
}
```

---

## 👥 User Management API (Admin)

### 1. Danh Sách User
```
GET /api/users
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "data": [
    {
      "id": 1,
      "ten": "Nguyễn Văn A",
      "email": "user@example.com",
      "vai_tro": "user",
      "hang_thanh_vien": "thuong",
      "ngay_tao": "2024-11-01T10:00:00Z"
    }
  ],
  "count": 20
}
```

### 2. Chi Tiết User
```
GET /api/users/1
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "data": { ... }
}
```

### 3. Cập Nhật User
```
PUT /api/users/1
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "ten": "Nguyễn Văn B"
}

Response 200:
{
  "success": true,
  "message": "Cập nhật thông tin thành công",
  "data": { ... }
}
```

### 4. Xóa User
```
DELETE /api/users/1
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "message": "Xóa user thành công"
}
```

---

## ⚙️ Admin API

### 1. Danh Sách Tất Cả Booking
```
GET /api/admin/booking
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "data": [
    {
      "id": 5,
      "phong_id": 1,
      "ngay_nhan": "2024-12-20",
      "ngay_tra": "2024-12-22",
      "trang_thai": "cho_xac_nhan",
      "ten_nguoi_dung": "Nguyễn Văn A",
      "ten_phong": "Phòng 101"
    }
  ],
  "count": 15
}
```

### 2. Nâng Cấp VIP
```
PUT /api/admin/len-vip/1
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "message": "Nâng cấp VIP thành công"
}
```

### 3. Thống Kê Doanh Thu
```
GET /api/admin/doanh-thu
Authorization: Bearer <admin_token>

Response 200:
{
  "success": true,
  "data": {
    "tong_doanh_thu": 50000000,
    "tong_so_lan": 50
  }
}
```

---

## 🔍 Status Codes

| Code | Meaning |
|------|---------|
| 200 | Thành công |
| 201 | Tạo mới thành công |
| 400 | Lỗi request (thiếu thông tin, dữ liệu sai) |
| 401 | Chưa đăng nhập hoặc token không hợp lệ |
| 403 | Không có quyền truy cập |
| 404 | Không tìm thấy tài nguyên |
| 409 | Dữ liệu đã tồn tại |
| 500 | Lỗi server |

---

## 🔑 JWT Token

Token sẽ hết hạn sau **7 ngày**. Token chứa thông tin:
- `id`: User ID
- `vai_tro`: "user" hoặc "admin"
- `hang_thanh_vien`: "thuong" hoặc "vip"
- `exp`: Thời gian hết hạn

Cách sử dụng:
```
Authorization: Bearer <token_value>
```

---

## 📝 Lưu Ý Quan Trọng

1. **Booking có trạng thái**: `cho_xac_nhan` → `da_xac_nhan` (sau khi thanh toán)
2. **Thanh toán có trạng thái**: `dang_xu_ly` → `da_thanh_toan` hoặc `that_bai`
3. **Chỉ có thể thanh toán** cho booking có trạng thái `cho_xac_nhan` hoặc `da_xac_nhan`
4. **Không thể hủy** booking khi đang ở phòng (`dang_o`)
5. **Tính tiền**: Số tiền = Giá phòng × Số đêm
6. **Admin** có thể truy cập tất cả endpoints với prefix `/api/admin`

---

## 🧪 Ví Dụ Test Flow

1. **Đăng ký user**
   ```bash
   POST /api/auth/dang-ky
   ```

2. **Đăng nhập**
   ```bash
   POST /api/auth/dang-nhap
   (Lấy token)
   ```

3. **Lấy phòng trống**
   ```bash
   GET /api/phong/phong-trong?ngay_nhan=2024-12-20&ngay_tra=2024-12-22
   ```

4. **Đặt phòng**
   ```bash
   POST /api/dat-phong (với token)
   ```

5. **Thanh toán**
   ```bash
   POST /api/thanh-toan/thanh-toan (với token)
   ```

6. **Xem lịch sử thanh toán**
   ```bash
   GET /api/thanh-toan/lich-su (với token)
   ```

---

## 📞 Support

Nếu gặp lỗi, kiểm tra:
1. Token có hợp lệ không
2. Dữ liệu request có đúng format không
3. Database đã được tạo đủ bảng chưa
4. Các biến môi trường (.env) đã được cấu hình
