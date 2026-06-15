const API_URL = 'http://localhost:3002/api';

const getToken = () => localStorage.getItem('hotel_demo_token');
const getHeaders = (extra = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...extra
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

const handleResponse = async (response) => {
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.message || data.error || 'Lỗi kết nối đến API');
  }
  return data;
};

export const apiGet = async (path) => {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'GET',
    headers: getHeaders()
  });
  return handleResponse(response);
};

export const apiPost = async (path, body) => {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(body)
  });
  return handleResponse(response);
};

export const apiPut = async (path, body) => {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify(body)
  });
  return handleResponse(response);
};

export const apiDelete = async (path) => {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'DELETE',
    headers: getHeaders()
  });
  return handleResponse(response);
};

export const showToast = (message, type = 'success') => {
  const containerId = 'demo-toast-container';
  let container = document.getElementById(containerId);
  if (!container) {
    container = document.createElement('div');
    container.id = containerId;
    container.className = 'toast-container p-0';
    document.body.appendChild(container);
  }
  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center text-bg-${type} border-0 mb-2`;
  toastEl.role = 'alert';
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${escapeHtml(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
  `;
  container.appendChild(toastEl);
  const toast = new bootstrap.Toast(toastEl, { delay: 3500 });
  toast.show();
  toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
};

export const formatMoney = (value) => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);
};

export const escapeHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
};

export const saveSession = (token, user) => {
  localStorage.setItem('hotel_demo_token', token);
  localStorage.setItem('hotel_demo_user', JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem('hotel_demo_token');
  localStorage.removeItem('hotel_demo_user');
};

export const getSessionUser = () => {
  const raw = localStorage.getItem('hotel_demo_user');
  return raw ? JSON.parse(raw) : null;
};

export default {
  API_URL,
  apiGet,
  apiPost,
  apiPut,
  apiDelete,
  showToast,
  formatMoney,
  escapeHtml,
  saveSession,
  clearSession,
  getSessionUser
};
