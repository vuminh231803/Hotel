const express = require('express');
const router = express.Router();

const { 
  layDanhSachUser, 
  layChiTietUser, 
  suaUser, 
  xoaUser 
} = require('../controllers/usercontroller');

const checkAuth = require('../middleware/checkauth');
const checkAdmin = require('../middleware/checkadmin');

// GET /api/users
router.get('/', checkAuth, checkAdmin, layDanhSachUser);
router.get('/:id', checkAuth, checkAdmin, layChiTietUser);
router.put('/:id', checkAuth, checkAdmin, suaUser);
router.delete('/:id', checkAuth, checkAdmin, xoaUser);

module.exports = router;
