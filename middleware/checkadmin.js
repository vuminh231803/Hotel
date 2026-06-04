/**
 * Middleware kiểm tra quyền Admin
 * Kiểm tra xem user có vai trò 'admin' không
 * LUÔN sử dụng middleware này AFTER checkAuth
 * 
 * Cách sử dụng: Thêm cả checkAuth và checkAdmin vào router
 * Ví dụ: router.delete('/:id', checkAuth, checkAdmin, controller)
 * 
 * Lưu ý: req.user phải được set bởi checkAuth middleware trước
 */
const checkAdmin = (req, res, next) => {
  // Kiểm tra xem user có quyền admin không (vai_tro = 'admin')
  // req.user?.vai_tro dùng optional chaining để tránh lỗi nếu req.user không tồn tại
  if (req.user?.vai_tro !== 'admin') {
    return res.status(403).json({ 
      success: false, 
      message: 'Bạn không có quyền admin' 
    });
  }

  // User có quyền admin, chuyển tiếp đến handler tiếp theo
  next();
};

module.exports = checkAdmin;