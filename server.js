const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');

// Cấu hình biến môi trường từ file .env
dotenv.config();

// Tạo ứng dụng Express
const app = express();

// ========== Import Jobs ==========
// Import job auto-cancel expired bookings
const { startAutoCancelJob } = require('./jobs/autoCancelExpiredBookings');

// Middleware - xử lý request/response
// Cho phép parse JSON từ request body
app.use(express.json());
// Cho phép Cross-Origin Resource Sharing (CORS)
app.use(cors());

// ========== Import Routes ==========
// Các route handler cho từng tính năng
const authRoutes = require('./routes/authroutes');
const phongRoutes = require('./routes/phongroutes');
const datPhongRoutes = require('./routes/datphongroutes');
const adminRoutes = require('./routes/adminroutes');
const userRoutes = require('./routes/userroutes');       
const danhGiaRoutes = require('./routes/danhgiaroutes');
const paymentRoutes = require('./routes/paymentroutes'); // Import payment routes

// ========== Sử dụng Routes ==========
// Đăng ký các route với prefix /api
app.use('/api/auth', authRoutes);           // Xác thực người dùng
app.use('/api/phong', phongRoutes);         // Quản lý phòng
app.use('/api/dat-phong', datPhongRoutes);  // Đặt/hủy phòng
app.use('/api/admin', adminRoutes);         // Chức năng admin
app.use('/api/users', userRoutes);          // Quản lý người dùng
app.use('/api/danh-gia', danhGiaRoutes);    // Đánh giá phòng
app.use('/api/thanh-toan', paymentRoutes);  // Thanh toán

// ========== Test Server ==========
// Route kiểm tra server chạy bình thường
app.get('/', (req, res) => {
  res.send('Server backend quản lý đặt phòng khách sạn đang chạy!');
});

// ========== Error Handler ==========
// Middleware xử lý lỗi 404 - route không tìm thấy
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    message: 'Route không tồn tại' 
  });
});

// ========== Khởi động Server ==========
// Lấy PORT từ biến môi trường hoặc dùng port 3002 mặc định
const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`✅ Server chạy tại http://localhost:${PORT}`);
  
  // Khởi động job auto-cancel expired bookings
  startAutoCancelJob();
});