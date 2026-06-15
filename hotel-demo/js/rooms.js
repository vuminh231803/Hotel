import { apiGet, showToast, formatMoney, clearSession, escapeHtml } from './api.js';

const sampleRooms = [
  { id: 1, ten_phong: 'Deluxe Sea View', loai: 'deluxe', gia: 1200000, mo_ta: 'Phòng deluxe có ban công hướng biển, phù hợp 2 khách.', image: 'https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1200&q=80' },
  { id: 2, ten_phong: 'Superior Garden', loai: 'thuong', gia: 850000, mo_ta: 'Phòng đẹp, sáng, gần vườn cảnh và nhiều cây xanh.', image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=80' },
  { id: 3, ten_phong: 'VIP Royal Suite', loai: 'vip', gia: 2200000, mo_ta: 'Suite VIP sang trọng với phòng khách riêng, phù hợp khách cao cấp.', image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80' }
];

const createRoomCard = (room) => {
  const wrapper = document.createElement('div');
  wrapper.className = 'col-md-6 col-lg-4 mb-4';
  wrapper.innerHTML = `
    <div class="card card-room overflow-hidden">
      <div class="position-relative">
        <img src="${escapeHtml(room.image || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80')}" class="w-100" alt="${escapeHtml(room.ten_phong)}">
        <span class="badge bg-primary room-badge text-uppercase">${escapeHtml(room.loai)}</span>
      </div>
      <div class="card-body">
        <h5>${escapeHtml(room.ten_phong)}</h5>
        <p class="text-muted small mb-2">${escapeHtml(room.mo_ta || 'Phòng đẹp, sạch sẽ và tiện nghi.')}</p>
        <div class="d-flex justify-content-between align-items-center">
          <span class="fw-bold text-primary">${formatMoney(room.gia)}</span>
          <a class="btn btn-sm btn-outline-primary" href="${resolveUserLink(`room-detail.html?id=${room.id}`)}">Chi tiết</a>
        </div>
      </div>
    </div>
  `;
  return wrapper;
};

const renderRoomList = (rooms, container) => {
  container.innerHTML = '';
  if (!rooms.length) {
    container.innerHTML = '<div class="col-12"><div class="alert alert-warning">Không tìm thấy phòng phù hợp. Vui lòng thử lại.</div></div>';
    return;
  }
  rooms.forEach((room) => container.appendChild(createRoomCard(room)));
};

export const loadFeaturedRooms = async () => {
  const container = document.getElementById('featured-rooms');
  if (!container) return;
  try {
    const response = await apiGet('/phong');
    renderRoomList(response.data.slice(0, 6), container);
  } catch (error) {
    showToast('Không thể tải phòng từ backend. Hiển thị dữ liệu mẫu.', 'warning');
    renderRoomList(sampleRooms, container);
  }
};

const resolveUserLink = (path) => {
  const isUserPage = window.location.pathname.includes('/user/');
  return isUserPage ? `./${path}` : `user/${path}`;
};

const filterRooms = (rooms, query, priceMin, priceMax, type) => {
  return rooms.filter((room) => {
    const nameLabel = `${room.ten_phong} ${room.mo_ta}`.toLowerCase();
    if (query && !nameLabel.includes(query.toLowerCase())) return false;
    if (type && type !== 'all' && room.loai !== type) return false;
    if (priceMin && room.gia < priceMin) return false;
    if (priceMax && room.gia > priceMax) return false;
    return true;
  });
};

const queryStringToObject = () => {
  return Object.fromEntries(new URLSearchParams(window.location.search));
};

const renderSearchForm = (params) => {
  const queryInput = document.querySelector('#search-query');
  const typeInput = document.querySelector('#filter-type');
  const minInput = document.querySelector('#filter-min');
  const maxInput = document.querySelector('#filter-max');
  const checkinInput = document.querySelector('#filter-checkin');
  const checkoutInput = document.querySelector('#filter-checkout');
  const dateHint = document.querySelector('#date-hint');
  if (queryInput) queryInput.value = params.q || '';
  if (typeInput) typeInput.value = params.type || 'all';
  if (minInput) minInput.value = params.min || '';
  if (maxInput) maxInput.value = params.max || '';
  if (checkinInput) checkinInput.value = params.checkin || '';
  if (checkoutInput) checkoutInput.value = params.checkout || '';
  if (dateHint && params.checkin && params.checkout) {
    dateHint.textContent = `Dang hien thi phong trong tu ${params.checkin} den ${params.checkout}.`;
  }
};

export const initRoomSearch = async () => {
  const container = document.getElementById('rooms-grid');
  if (!container) return;
  const params = queryStringToObject();
  renderSearchForm(params);

  try {
    const endpoint = params.checkin && params.checkout
      ? `/phong/phong-trong?ngay_nhan=${encodeURIComponent(params.checkin)}&ngay_tra=${encodeURIComponent(params.checkout)}`
      : '/phong';
    const response = await apiGet(endpoint);
    const rooms = response.data;
    const filtered = filterRooms(
      rooms,
      params.q || '',
      params.min ? Number(params.min) : null,
      params.max ? Number(params.max) : null,
      params.type || 'all'
    );
    renderRoomList(filtered, container);
  } catch (error) {
    showToast('Không thể tải dữ liệu phòng. Hiển thị mẫu.', 'warning');
    renderRoomList(sampleRooms, container);
  }

  const searchForm = document.getElementById('room-search-form');
  if (searchForm) {
    searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const q = document.getElementById('search-query').value.trim();
      const type = document.getElementById('filter-type').value;
      const min = document.getElementById('filter-min').value;
      const max = document.getElementById('filter-max').value;
      const checkin = document.getElementById('filter-checkin').value;
      const checkout = document.getElementById('filter-checkout').value;
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (type) params.set('type', type);
      if (min) params.set('min', min);
      if (max) params.set('max', max);
      if (checkin) params.set('checkin', checkin);
      if (checkout) params.set('checkout', checkout);
      window.location.search = params.toString();
    });
  }
};

export const loadRoomDetail = async () => {
  const detailContainer = document.getElementById('room-detail');
  if (!detailContainer) return;
  const params = queryStringToObject();
  const roomId = params.id;
  if (!roomId) {
    detailContainer.innerHTML = '<div class="alert alert-danger">Không tìm thấy phòng.</div>';
    return;
  }
  try {
    const response = await apiGet(`/phong/${roomId}`);
    const room = response.data;
    detailContainer.innerHTML = `
      <div class="row align-items-center">
        <div class="col-lg-6 mb-4">
          <img src="${escapeHtml(room.image || 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80')}" class="img-fluid rounded-4" alt="${escapeHtml(room.ten_phong)}">
        </div>
        <div class="col-lg-6">
          <h2>${escapeHtml(room.ten_phong)}</h2>
          <span class="badge bg-primary text-uppercase mb-3">${escapeHtml(room.loai)}</span>
          <p class="lead">${escapeHtml(room.mo_ta || 'Phòng rộng rãi với nhiều tiện ích.')}</p>
          <h4 class="text-primary">${formatMoney(room.gia)} / đêm</h4>
          <ul class="list-group list-group-flush mb-3">
            <li class="list-group-item">Tiện nghi: Wifi, điều hòa, minibar, TV, bể sục</li>
            <li class="list-group-item">Diện tích: 32m²</li>
            <li class="list-group-item">Số khách tối đa: 2</li>
          </ul>
          <a href="${resolveUserLink(`bookings.html?room_id=${room.id}`)}" class="btn btn-primary">Đặt phòng ngay</a>
        </div>
      </div>
    `;
  } catch (error) {
    showToast(error.message, 'danger');
    detailContainer.innerHTML = '<div class="alert alert-danger">Lỗi khi tải thông tin phòng.</div>';
  }
};

const initHeroSearch = () => {
  const heroSearch = document.getElementById('hero-search-form');
  if (!heroSearch) return;
  heroSearch.addEventListener('submit', (event) => {
    event.preventDefault();
    const ngayNhan = document.getElementById('hero-checkin').value;
    const ngayTra = document.getElementById('hero-checkout').value;
    const params = new URLSearchParams();
    if (ngayNhan) params.set('checkin', ngayNhan);
    if (ngayTra) params.set('checkout', ngayTra);
    window.location.href = `user/rooms.html?${params.toString()}`;
  });
};

const logout = () => {
  clearSession();
  window.location.href = window.location.pathname.includes('/user/') ? '../login.html' : 'login.html';
};

const createNavbar = () => {
  const nav = document.querySelector('nav .navbar-nav');
  if (!nav) return;
  const token = localStorage.getItem('hotel_demo_token');
  if (token) {
    nav.innerHTML = `
      <li class="nav-item"><a class="nav-link" href="user/rooms.html">Phòng</a></li>
      <li class="nav-item"><a class="nav-link" href="user/bookings.html">Booking</a></li>
      <li class="nav-item"><a class="nav-link" href="user/payments.html">Thanh toán</a></li>
      <li class="nav-item"><button id="logoutBtn" class="btn btn-outline-primary ms-3">Đăng xuất</button></li>
    `;
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', logout);
    }
  }
};

window.addEventListener('DOMContentLoaded', () => {
  initHeroSearch();
  createNavbar();

  if (document.getElementById('featured-rooms')) {
    loadFeaturedRooms();
  }
  if (document.getElementById('rooms-grid')) {
    initRoomSearch();
  }
  if (document.getElementById('room-detail')) {
    loadRoomDetail();
  }
});
