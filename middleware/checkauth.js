const jwt = require('jsonwebtoken');
require('dotenv').config();

/**
 * Middleware kiểm tra xác thực JWT
 * Kiểm tra xem request có chứa token JWT hợp lệ không
 * Nếu hợp lệ, giải mã token và thêm thông tin user vào req.user
 * Nếu không hợp lệ, trả về lỗi 401
 * 
 * Cách sử dụng: Thêm checkAuth vào router.get/post/put/delete()
 * Ví dụ: router.get('/', checkAuth, controller)
 * 
 * Client cần gửi token trong header: Authorization: Bearer <token>
 */
const checkAuth = (req, res, next) => {
  // Lấy Authorization header từ request
  const authHeader = req.headers.authorization;

  // Kiểm tra header có tồn tại và bắt đầu bằng "Bearer "
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      success: false, 
      message: 'Chưa đăng nhập - vui lòng cung cấp token' 
    });
  }

  // Tách token từ header (format: "Bearer <token>")
  const token = authHeader.split(' ')[1];

  try {
    // Xác minh và giải mã token JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Thêm thông tin user từ token vào request object
    // Sau đó có thể dùng req.user trong controller
    req.user = decoded;
    // Chuyển tiếp đến handler tiếp theo
    next();
  } catch (err) {
    // Token không hợp lệ, hết hạn hoặc bị chỉnh sửa
    return res.status(401).json({ 
      success: false, 
      message: 'Token không hợp lệ hoặc đã hết hạn' 
    });
  }
};

module.exports = checkAuth;