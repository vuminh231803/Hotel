# 🧪 API Test Guide - Ready to Use

## 🚀 Quick Start Test Flow

### Step 1: Đăng Ký User Thường
```
POST http://localhost:3002/api/auth/dang-ky
Content-Type: application/json

{
  "ten": "Nguyen Van A",
  "email": "test123@gmail.com",
  "mat_khau": "123456"
}

Expected Response 201:
{
  "success": true,
  "message": "Đăng ký thành công"
}
```

---

### Step 2: Đăng Nhập User Thường
```
POST http://localhost:3002/api/auth/dang-nhap
Content-Type: application/json

{
  "email": "test123@gmail.com",
  "mat_khau": "123456"
}

Expected Response 200:
{
  "success": true,
  "message": "Đăng nhập thành công",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 6,
    "ten": "Nguyen Van A",
    "email": "test123@gmail.com",
    "vai_tro": "user",
    "hang_thanh_vien": "thuong"
  }
}

👉 COPY TOKEN này để dùng cho các bước sau
```

---

### Step 3: Đăng Nhập VIP (có sẵn)
```
POST http://localhost:3002/api/auth/dang-nhap
Content-Type: application/json

{
  "email": "minh@gmail.com",
  "mat_khau": "123456"
}

Expected Response 200:
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 12,
    "hang_thanh_vien": "vip"
  }
}

👉 COPY TOKEN này để test xem phòng VIP
```

---

### Step 4: Lấy Danh Sách Phòng (KHÔNG cần login)
```
GET http://localhost:3002/api/phong

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 1,
      "ten_phong": "Phòng 101 - Updated",
      "gia": 550000,
      "loai": "thuong",
      "ngay_tao": "2026-04-02T07:41:00.180Z"
    },
    {
      "id": 3,
      "ten_phong": "Phòng 102",
      "gia": 600000,
      "loai": "deluxe",
      "ngay_tao": "2026-04-02T06:41:00.180Z"
    }
  ],
  "count": 8,
  "is_vip": false
}

💡 User thường: thấy phòng loại "thuong" và "deluxe"
💡 User VIP: thấy tất cả loại + "vip"
```

---

### Step 5: Lấy Phòng Trống (KHÔNG cần login)
```
GET http://localhost:3002/api/phong/phong-trong?ngay_nhan=2026-05-15&ngay_tra=2026-05-17

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 2,
      "ten_phong": "Phòng 102",
      "gia": 600000,
      "loai": "deluxe",
      "ngay_tao": "2026-04-02T06:41:00.180Z"
    },
    {
      "id": 3,
      "ten_phong": "Phòng 103",
      "gia": 650000,
      "loai": "thuong",
      "ngay_tao": "2026-04-02T07:41:00.180Z"
    }
  ],
  "count": 2,
  "is_vip": false
}

💡 Nếu có VIP token:
Authorization: Bearer <vip_token>
→ Sẽ thấy thêm phòng loại "vip"
```

---

### Step 6: Lấy Phòng Trống với VIP Token
```
GET http://localhost:3002/api/phong/phong-trong?ngay_nhan=2026-05-15&ngay_tra=2026-05-17
Authorization: Bearer <vip_token>

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 1,
      "ten_phong": "Suite Deluxe",
      "gia": 5000000,
      "loai": "vip",
      "ngay_tao": "2026-04-02T07:41:00.180Z"
    },
    {
      "id": 2,
      "ten_phong": "Phòng 102",
      "gia": 600000,
      "loai": "deluxe"
    }
  ],
  "count": 3,
  "is_vip": true
}

✅ VIP user thấy cả phòng "vip"!
```

---

### Step 7: Đặt Phòng (CẦN login)
```
POST http://localhost:3002/api/dat-phong
Authorization: Bearer <token_từ_step_2>
Content-Type: application/json

{
  "phong_id": 2,
  "ngay_nhan": "2026-05-20",
  "ngay_tra": "2026-05-22"
}

Expected Response 201:
{
  "success": true,
  "message": "Đặt phòng thành công",
  "booking_id": 3,
  "ngay_tao": "2026-05-11T14:30:00Z",
  "thoi_gian_het_han": "2026-05-11T14:45:00Z",
  "thong_bao": "Bạn có 15 phút để thanh toán, sau đó đơn sẽ tự động hủy nếu chưa thanh toán"
}

💡 User thường: 15 phút để thanh toán
💡 User VIP: 60 phút để thanh toán
```

---

### Step 8: Xem Booking Của Tôi
```
GET http://localhost:3002/api/dat-phong/cua-toi
Authorization: Bearer <token_từ_step_2>

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 3,
      "phong_id": 2,
      "ngay_nhan": "2026-05-20",
      "ngay_tra": "2026-05-22",
      "trang_thai": "cho_xac_nhan",
      "ngay_tao": "2026-05-11T14:30:00Z",
      "ten_phong": "Phòng 102",
      "gia": 600000,
      "loai": "deluxe"
    }
  ],
  "count": 1
}
```

---

### Step 9: Xem Tất Cả Booking (Debug)
```
GET http://localhost:3002/api/dat-phong

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 2,
      "nguoi_dung_id": 9,
      "phong_id": 7,
      "ngay_nhan": "2026-08-04",
      "ngay_tra": "2026-12-04",
      "trang_thai": "da_xac_nhan",
      "ngay_tao": "2026-05-08T09:11:36.792Z",
      "ten_phong": "Phòng 101",
      "gia": 100000,
      "loai": "thuong",
      "email": "user@example.com",
      "ten": "Nguyễn Văn A"
    },
    {
      "id": 3,
      "nguoi_dung_id": 6,
      "phong_id": 2,
      "ngay_nhan": "2026-05-20",
      "ngay_tra": "2026-05-22",
      "trang_thai": "cho_xac_nhan",
      "ngay_tao": "2026-05-11T14:30:00Z",
      "ten_phong": "Phòng 102",
      "gia": 600000,
      "loai": "deluxe",
      "email": "test123@gmail.com",
      "ten": "Nguyen Van A"
    }
  ],
  "count": 2
}

💡 Giúp debug lý do tại sao phòng vẫn hiển thị/không hiển thị
```

---

### Step 10: Thanh Toán Booking (CẦN login)
```
POST http://localhost:3002/api/thanh-toan/thanh-toan
Authorization: Bearer <token_từ_step_2>
Content-Type: application/json

{
  "booking_id": 3,
  "phuong_thuc_thanh_toan": "the_credit"
}

Phương Thức Hợp Lệ:
- "the_credit": Thẻ tín dụng
- "the_debit": Thẻ ghi nợ
- "vi_dien_tu": Ví điện tử
- "chuyen_khoan": Chuyển khoản

Expected Response 200 (Thành Công):
{
  "success": true,
  "message": "Thanh toán thành công",
  "payment_id": 15,
  "so_tien": 1200000,
  "trang_thai": "da_thanh_toan"
}

Expected Response 400 (Thất Bại):
{
  "success": false,
  "message": "Thanh toán thất bại. Vui lòng thử lại",
  "payment_id": 15
}
```

---

### Step 11: Xem Lịch Sử Thanh Toán
```
GET http://localhost:3002/api/thanh-toan/lich-su
Authorization: Bearer <token_từ_step_2>

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 15,
      "booking_id": 3,
      "so_tien": 1200000,
      "phuong_thuc_thanh_toan": "the_credit",
      "trang_thai": "da_thanh_toan",
      "thoi_gian_tao": "2026-05-11T14:35:00Z",
      "thoi_gian_thanh_toan": "2026-05-11T14:35:30Z",
      "ngay_nhan": "2026-05-20",
      "ngay_tra": "2026-05-22",
      "ten_phong": "Phòng 102",
      "gia": 600000
    }
  ]
}

💡 Số tiền = Giá phòng × Số đêm = 600000 × 2 = 1200000
```

---

### Step 12: Hủy Booking
```
DELETE http://localhost:3002/api/dat-phong/3
Authorization: Bearer <token_từ_step_2>

Expected Response 200:
{
  "success": true,
  "message": "Hủy đặt phòng thành công"
}

💡 Chỉ có thể hủy khi chưa check-in (trang_thai != 'dang_o')
```

---

### Step 13: Đánh Giá Phòng
```
POST http://localhost:3002/api/danh-gia
Authorization: Bearer <token_từ_step_2>
Content-Type: application/json

{
  "phong_id": 2,
  "so_sao": 5,
  "binh_luan": "Phòng sạch sẽ, thoáng mát, dịch vụ tuyệt vời!"
}

Expected Response 201:
{
  "success": true,
  "message": "Đánh giá thành công",
  "data": {
    "id": 10,
    "so_sao": 5,
    "binh_luan": "Phòng sạch sẽ...",
    "ngay_tao": "2026-05-11T15:00:00Z"
  }
}
```

---

### Step 14: Xem Đánh Giá Phòng (KHÔNG cần login)
```
GET http://localhost:3002/api/danh-gia/phong/2

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 10,
      "so_sao": 5,
      "binh_luan": "Phòng sạch sẽ, thoáng mát...",
      "ngay_tao": "2026-05-11T15:00:00Z",
      "ten_nguoi_dung": "Nguyen Van A"
    }
  ],
  "count": 1
}
```

---

### Step 15: Xem Thông Tin User Hiện Tại
```
GET http://localhost:3002/api/auth/me
Authorization: Bearer <token_từ_step_2>

Expected Response 200:
{
  "success": true,
  "user": {
    "id": 6,
    "vai_tro": "user",
    "hang_thanh_vien": "thuong"
  }
}
```

---

## 🔐 Admin API Tests

### A. Đăng Nhập Admin
```
POST http://localhost:3002/api/auth/dang-nhap
Content-Type: application/json

{
  "email": "admin@gmail.com",
  "mat_khau": "123456"
}

Expected Response 200:
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 2,
    "vai_tro": "admin",
    "hang_thanh_vien": "thuong"
  }
}

👉 COPY TOKEN này để dùng cho admin APIs
```

---

### B. Danh Sách Tất Cả User
```
GET http://localhost:3002/api/users
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 2,
      "ten": "admin",
      "email": "admin@gmail.com",
      "vai_tro": "admin",
      "hang_thanh_vien": "thuong",
      "ngay_tao": "2026-04-02T05:38:16.048Z"
    },
    {
      "id": 5,
      "ten": "admin",
      "email": "admin2@gmail.com",
      "vai_tro": "admin",
      "hang_thanh_vien": "thuong",
      "ngay_tao": "2026-04-02T06:38:16.048Z"
    }
  ],
  "count": 8
}
```

---

### C. Nâng Cấp User Thành VIP
```
PUT http://localhost:3002/api/admin/len-vip/6
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "message": "Nâng cấp VIP thành công",
  "data": {
    "id": 6,
    "ten": "Nguyen Van A",
    "email": "test123@gmail.com",
    "hang_thanh_vien": "vip"
  }
}

💡 User ID 6 bây giờ có thể xem phòng VIP
```

---

### D. Danh Sách Tất Cả Booking
```
GET http://localhost:3002/api/admin/booking
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 2,
      "phong_id": 7,
      "ngay_nhan": "2026-08-04",
      "ngay_tra": "2026-12-04",
      "trang_thai": "da_xac_nhan",
      "ten_nguoi_dung": "Nguyễn Văn A",
      "ten_phong": "Phòng 101"
    }
  ],
  "count": 2
}
```

---

### D2. Check-In Booking (Admin)
```
PUT http://localhost:3002/api/admin/checkin/2
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "message": "Check-in thành công"
}
```

💡 Chỉ Admin mới được phép thao tác.
💡 Booking phải có trạng thái `da_xac_nhan` hoặc `da_thanh_toan`.

---

### D3. Check-Out Booking (Admin)
```
PUT http://localhost:3002/api/admin/checkout/2
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "message": "Check-out thành công"
}
```

💡 Chỉ Admin mới được phép thao tác.
💡 Booking phải đang ở trạng thái `dang_o`.

---

### E. Thống Kê Doanh Thu
```
GET http://localhost:3002/api/admin/doanh-thu
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "data": {
    "tong_doanh_thu": 1200000,
    "tong_so_lan": 1
  }
}
```

---

### E2. 🆕 Top 10 Users Chi Tiêu Nhiều Nhất
```
GET http://localhost:3002/api/admin/top-users
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "data": [
    {
      "id": 9,
      "ten": "Nguyễn Văn A",
      "email": "user@example.com",
      "hang_thanh_vien": "user",
      "tong_booking": 2,
      "tong_thanh_toan": 1,
      "tong_chi_tieu": "1200000",
      "danh_gia_trung_binh": "4.5"
    },
    {
      "id": 6,
      "ten": "Nguyen Van A",
      "email": "test123@gmail.com",
      "hang_thanh_vien": "thuong",
      "tong_booking": 1,
      "tong_thanh_toan": 0,
      "tong_chi_tieu": null,
      "danh_gia_trung_binh": null
    }
  ],
  "count": 2
}

💡 Hiển thị:
  - tong_booking: Tổng số đơn đặt phòng
  - tong_thanh_toan: Tổng số lần thanh toán thành công
  - tong_chi_tieu: Tổng số tiền đã chi tiêu
  - danh_gia_trung_binh: Điểm đánh giá trung bình của user
```

---

### F. Thêm Phòng Mới (Admin)
```
POST http://localhost:3002/api/phong
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "ten_phong": "Phòng VIP 501",
  "gia": 3000000,
  "loai": "vip"
}

Expected Response 201:
{
  "success": true,
  "message": "Thêm phòng thành công",
  "data": {
    "id": 11,
    "ten_phong": "Phòng VIP 501",
    "gia": 3000000,
    "loai": "vip",
    "ngay_tao": "2026-05-11T15:30:00Z"
  }
}

Loại Phòng Hợp Lệ:
- "thuong": Phòng thường
- "deluxe": Phòng deluxe
- "vip": Phòng VIP (chỉ VIP user mới đặt được)
```

---

### G. Cập Nhật Phòng (Admin)
```
PUT http://localhost:3002/api/phong/1
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "ten_phong": "Phòng 101 - Premium",
  "gia": 750000,
  "loai": "deluxe"
}

Expected Response 200:
{
  "success": true,
  "message": "Cập nhật phòng thành công",
  "data": {
    "id": 1,
    "ten_phong": "Phòng 101 - Premium",
    "gia": 750000,
    "loai": "deluxe",
    "ngay_tao": "2026-04-02T07:41:00.180Z"
  }
}
```

---

### H. Xóa Phòng (Admin)
```
DELETE http://localhost:3002/api/phong/11
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "message": "Xóa phòng thành công"
}

💡 Chỉ xóa được nếu phòng không có booking chưa hoàn tất
```

---

### I. Thống Kê Doanh Thu Chi Tiết
```
GET http://localhost:3002/api/thanh-toan/thong-ke/doanh-thu
Authorization: Bearer <admin_token>

Expected Response 200:
{
  "success": true,
  "summary": [
    {
      "trang_thai": "da_thanh_toan",
      "so_lan": 1,
      "tong_tien": "1200000"
    },
    {
      "trang_thai": "dang_xu_ly",
      "so_lan": 0,
      "tong_tien": null
    }
  ],
  "daily_revenue": [
    {
      "ngay": "2026-05-11",
      "tong_tien": "1200000"
    }
  ]
}
```

---

## 📋 Tài Khoản Test Có Sẵn

### User Thường
```
Email: test123@gmail.com
Mật Khẩu: 123456
(Chạy Step 2 để đăng nhập)
```

### User VIP
```
Email: minh@gmail.com
Mật Khẩu: 123456
(Chạy Step 3 để đăng nhập)
```

### Admin
```
Email: admin@gmail.com
Mật Khẩu: 123456
(Chạy Admin A để đăng nhập)
```

---

## 🎯 Test Scenario: Full User Journey

1. ✅ **Step 1**: Đăng ký user mới
2. ✅ **Step 2**: Đăng nhập (lấy token)
3. ✅ **Step 4**: Xem tất cả phòng
4. ✅ **Step 5**: Xem phòng trống (05/15 - 05/17)
5. ✅ **Step 7**: Đặt phòng
6. ✅ **Step 8**: Xem booking của tôi
7. ✅ **Step 10**: Thanh toán
8. ✅ **Step 11**: Xem lịch sử thanh toán
9. ✅ **Step 13**: Đánh giá phòng
10. ✅ **Step 14**: Xem đánh giá phòng

---

## 💡 Troubleshooting

### "Route không tồn tại" (404)
→ Kiểm tra URL có đúng không (thường thiếu `/api/`)

### "Chưa đăng nhập" (401)
→ Kiểm tra Authorization header: `Bearer <token>`
→ Token có bị hết hạn không? (7 ngày)

### "Không có quyền" (403)
→ Kiểm tra có phải admin không
→ Kiểm tra VIP status khi đặt phòng VIP

### "Phòng bị trùng lịch" (409)
→ Chọn ngày khác hoặc kiểm tra lịch booking bằng `GET /api/dat-phong`

### "Column không tồn tại" (500)
→ Kiểm tra database schema đúng chưa
→ Chạy SQL ở DATABASE_SETUP.md

---

## 🚀 Cách Test Bằng Postman/Thunder Client

1. Tạo collection mới
2. Thêm requests từ guide này
3. Dùng **Environment Variables** để lưu token:
   - `{{base_url}}`: http://localhost:3002
   - `{{token}}`: Paste token từ step 2
4. Dùng `{{base_url}}/api/...` và `Authorization: Bearer {{token}}`
5. Run sequence từ Step 1 → Step 15

---
