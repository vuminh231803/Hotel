const express = require('express');
const router = express.Router();

const { 
  danhGiaPhong, 
  layDanhGiaCuaPhong, 
  layTatCaDanhGia 
} = require('../controllers/danhgiacontroller');

const checkAuth = require('../middleware/checkauth');
const checkAdmin = require('../middleware/checkadmin');

router.post('/', checkAuth, danhGiaPhong);
router.get('/phong/:phong_id', layDanhGiaCuaPhong);
router.get('/', checkAuth, checkAdmin, layTatCaDanhGia);

module.exports = router;