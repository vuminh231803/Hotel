const jwt = require('jsonwebtoken');
require('dotenv').config();

/**
 * Middleware kiểm tra xác thực JWT (không bắt buộc)
 * Nếu có token hợp lệ, verify và thêm thông tin user vào req.user
 * Nếu không có token, cho phép request tiếp tục (req.user = undefined)
 * Nếu có token nhưng không hợp lệ, trả về lỗi
 * 
 * Cách sử dụng: router.get('/', checkAuthOptional, controller)
 * Client có thể gửi hoặc không gửi token: Authorization: Bearer <token>
 */
const checkAuthOptional = (req, res, next) => {
  // Lấy Authorization header từ request
  const authHeader = req.headers.authorization;

  // Nếu không có header, cho phép tiếp tục mà không set req.user
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = undefined;
    return next();
  }

  // Tách token từ header (format: "Bearer <token>")
  const token = authHeader.split(' ')[1];

  try {
    // Verify token và decode dữ liệu user
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Thêm thông tin user vào req.user
    req.user = decoded;
    
    // Tiếp tục tới handler tiếp theo
    next();
  } catch (err) {
    // Token không hợp lệ hoặc hết hạn
    return res.status(401).json({ 
      success: false, 
      message: 'Token không hợp lệ hoặc hết hạn: ' + err.message 
    });
  }
};

module.exports = checkAuthOptional;
