import { apiPost, saveSession, showToast } from './api.js';

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

const redirectToHome = (user) => {
  if (user && user.vai_tro === 'admin') {
    window.location.href = 'admin/dashboard.html';
  } else {
    window.location.href = 'user/rooms.html';
  }
};

if (loginForm) {
  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    try {
      const result = await apiPost('/auth/dang-nhap', { email, mat_khau: password });
      saveSession(result.token, result.user);
      showToast('Đăng nhập thành công', 'success');
      redirectToHome(result.user);
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
}

if (registerForm) {
  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const ten = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const so_dien_thoai = document.getElementById('register-phone').value.trim();
    const mat_khau = document.getElementById('register-password').value;
    try {
      await apiPost('/auth/dang-ky', { ten, email, mat_khau, so_dien_thoai });
      showToast('Đăng ký thành công. Vui lòng đăng nhập', 'success');
      setTimeout(() => {
        window.location.href = 'login.html';
      }, 1200);
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
}

export const logout = () => {
  localStorage.removeItem('hotel_demo_token');
  localStorage.removeItem('hotel_demo_user');
  window.location.href = 'login.html';
};

export default { logout };
