const express = require('express');
const router = express.Router();
const { 
  layDanhSachPhong, 
  themPhong, 
  suaPhong, 
  xoaPhong, 
  layPhongTrong,
  layChiTietPhong 
} = require('../controllers/phongcontroller');
const checkAuth = require('../middleware/checkauth');
const checkAuthOptional = require('../middleware/checkAuthOptional');
const checkAdmin = require('../middleware/checkadmin');

router.get('/', checkAuthOptional, layDanhSachPhong);
router.get('/phong-trong', checkAuthOptional, layPhongTrong);
router.get('/:id', checkAuthOptional, layChiTietPhong);
router.post('/', checkAuth, checkAdmin, themPhong);
router.put('/:id', checkAuth, checkAdmin, suaPhong);
router.delete('/:id', checkAuth, checkAdmin, xoaPhong);

module.exports = router;