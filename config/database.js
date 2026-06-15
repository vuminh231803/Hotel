const { Pool } = require('pg');
require('dotenv').config();

/**
 * Tạo connection pool cho PostgreSQL database
 * Pool sẽ tái sử dụng các kết nối để tối ưu hóa hiệu suất
 * 
 * Cấu hình kết nối từ biến môi trường .env:
 * - DB_USER: tên người dùng database
 * - DB_HOST: địa chỉ host database (localhost, IP, hoặc domain)
 * - DB_NAME: tên database
 * - DB_PASSWORD: mật khẩu kết nối
 * - DB_PORT: cổng database (mặc định 5432)
 */
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

/**
 * Event: Khi kết nối thành công
 * In ra console để xác nhận kết nối ok
 */
pool.on('connect', () => {
  console.log(' Kết nối database thành công');
});

/**
 * Event: Khi có lỗi kết nối
 * In ra lỗi để giúp debug
 */
pool.on('error', (err) => {
  console.error(' Lỗi kết nối database:', err.message);
});

// Xuất pool để sử dụng trong các file khác
module.exports = pool;