const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');

// Cấu hình biến môi trường từ file .env
dotenv.config();

// Tạo ứng dụng Express
const app = express();

// ========== Import Jobs ==========
const { startAutoCancelJob } = require('./jobs/autoCancelExpiredBookings');

// ========== Middleware Toàn Cục ==========
app.use(cors());

// Log request để dễ dàng kiểm tra luồng chạy và debug
app.use((req, res, next) => {
  console.log('[REQ]', req.method, req.originalUrl); // Dùng originalUrl để log đầy đủ đường dẫn
  next();
});

// Cơ chế lọc độc lập: Chỉ parse JSON cho các route thông thường. 
// Riêng Stripe webhook đi qua dạng Buffer thô (Raw Body)
app.use((req, res, next) => {
  if (req.originalUrl === '/api/thanh-toan/webhook') {
    return next();
  }
  return express.json()(req, res, next);
});

// ========== Import Routes ==========
const authRoutes = require('./routes/authroutes');
const phongRoutes = require('./routes/phongroutes');
const datPhongRoutes = require('./routes/datphongroutes');
const adminRoutes = require('./routes/adminroutes');
const userRoutes = require('./routes/userroutes');      
const danhGiaRoutes = require('./routes/danhgiaroutes');
const paymentRoutes = require('./routes/paymentroutes');

// ========== Sử dụng Routes với Cấu hình Prefix API ==========
app.use('/api/auth', authRoutes);           // Xác thực người dùng
app.use('/api/phong', phongRoutes);         // Quản lý phòng
app.use('/api/dat-phong', datPhongRoutes);  // Đặt/hủy phòng
app.use('/api/admin', adminRoutes);         // Chức năng quản trị hệ thống (Admin)
app.use('/api/users', userRoutes);          // Quản lý người dùng
app.use('/api/danh-gia', danhGiaRoutes);    // Đánh giá phòng
app.use('/api/thanh-toan', paymentRoutes);  // Hóa đơn & Cổng thanh toán

// ========== Test Server ==========
app.get('/', (req, res) => {
  res.send('Server backend quản lý đặt phòng khách sạn đang chạy!');
});

// ========== Middleware xử lý lỗi 404 ==========
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    message: 'Đường dẫn (Route) không tồn tại trên hệ thống. Vui lòng kiểm tra lại URL hoặc Method!' 
  });
});

// ========== Khởi động Server ==========
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server chạy tại http://localhost:${PORT}`);
  
  // Khởi động job tự động hủy các phòng hết hạn thanh toán cọc
  startAutoCancelJob();
});