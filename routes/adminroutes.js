const express = require('express');
const router = express.Router();
const { layTatCaDatPhong, lenVip, tinhDoanhThu, layTopUsers } = require('../controllers/admincontroller');
const checkAuth = require('../middleware/checkauth');
const checkAdmin = require('../middleware/checkadmin');

router.get('/tat-ca-dat-phong', checkAuth, checkAdmin, layTatCaDatPhong);
router.get('/booking', checkAuth, checkAdmin, layTatCaDatPhong); // Alias cho API docs
router.put('/len-vip/:id', checkAuth, checkAdmin, lenVip);
router.get('/doanh-thu', checkAuth, checkAdmin, tinhDoanhThu);
router.get('/top-users', checkAuth, checkAdmin, layTopUsers);

module.exports = router;