import { apiGet, apiPost, apiDelete, apiPut, showToast, escapeHtml } from './api.js';

// Map enum trang_thai -> { label, badge }
const BOOKING_STATUS = {
  cho_xac_nhan: { label: 'Chờ xác nhận', badge: 'secondary' },
  dang_xac_nhan: { label: 'Đang xác nhận', badge: 'warning' },
  da_xac_nhan: { label: 'Đã xác nhận', badge: 'info' },
  da_thanh_toan: { label: 'Đã thanh toán', badge: 'primary' },
  dang_o: { label: 'Đang ở', badge: 'success' },
  da_huy: { label: 'Đã hủy', badge: 'danger' },
  that_bai: { label: 'Thất bại', badge: 'danger' }
};
const renderStatusBadge = (status) => {
  const meta = BOOKING_STATUS[status] || { label: status || 'Không rõ', badge: 'secondary' };
  return `<span class="badge bg-${meta.badge} text-white">${escapeHtml(meta.label)}</span>`;
};

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('hotel_demo_token');
    localStorage.removeItem('hotel_demo_user');
    window.location.href = '../login.html';
  });
}

const bookingList = document.getElementById('booking-list');
const adminBookingsBody = document.getElementById('admin-bookings-body');
const paymentStatus = document.getElementById('payment-status');

const parseQuery = () => Object.fromEntries(new URLSearchParams(window.location.search));

const renderUserBookings = (bookings) => {
  if (!bookingList) return;
  bookingList.innerHTML = '';
  if (!bookings.length) {
    bookingList.innerHTML = '<div class="alert alert-warning">Bạn chưa có booking nào.</div>';
    return;
  }
  bookings.forEach((booking) => {
    const card = document.createElement('div');
    card.className = 'card mb-3';
    card.innerHTML = `
      <div class="card-body">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <div><strong>${escapeHtml(booking.ten_phong)}</strong> - ${escapeHtml(booking.loai)}</div>
          ${renderStatusBadge(booking.trang_thai)}
        </div>
        <p>Ngày nhận: ${escapeHtml(new Date(booking.ngay_nhan).toLocaleDateString())}</p>
        <p>Ngày trả: ${escapeHtml(new Date(booking.ngay_tra).toLocaleDateString())}</p>
        <button class="btn btn-sm btn-outline-danger" data-action="cancel" data-id="${booking.id}">Hủy booking</button>
      </div>
    `;
    bookingList.appendChild(card);
  });
};

const loadUserBookings = async () => {
  if (!bookingList) return;
  try {
    const response = await apiGet('/dat-phong/cua-toi');
    renderUserBookings(response.data);
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

if (bookingList) {
  loadUserBookings();
  bookingList.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.action === 'cancel') {
      const id = button.dataset.id;
      if (!confirm('Bạn có chắc muốn hủy booking này?')) return;
      try {
        await apiDelete(`/dat-phong/${id}`);
        showToast('Hủy booking thành công', 'success');
        loadUserBookings();
      } catch (error) {
        showToast(error.message, 'danger');
      }
    }
  });
}

const renderAdminBookings = (bookings) => {
  if (!adminBookingsBody) return;
  adminBookingsBody.innerHTML = '';
  if (!bookings.length) {
    adminBookingsBody.innerHTML = '<tr><td colspan="7">Không có booking.</td></tr>';
    return;
  }
  bookings.forEach((booking) => {
    let actions = '';
    if (['cho_xac_nhan', 'dang_xac_nhan'].includes(booking.trang_thai)) {
      actions += `<button class="btn btn-sm btn-outline-primary me-1" data-action="confirm" data-id="${booking.id}">Xác nhận</button>`;
    }
    if (['da_xac_nhan', 'da_thanh_toan'].includes(booking.trang_thai)) {
      actions += `<button class="btn btn-sm btn-outline-success me-1" data-action="checkin" data-id="${booking.id}">Check-in</button>`;
    }
    if (booking.trang_thai === 'dang_o') {
      actions += `<button class="btn btn-sm btn-outline-warning me-1" data-action="checkout" data-id="${booking.id}">Check-out</button>`;
    }
    if (!actions) {
      actions = '<span class="text-muted">Không có hành động</span>';
    }
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${booking.id}</td>
      <td>${escapeHtml(booking.ten_nguoi_dung)}</td>
      <td>${escapeHtml(booking.ten_phong)}</td>
      <td>${escapeHtml(new Date(booking.ngay_nhan).toLocaleDateString())}</td>
      <td>${escapeHtml(new Date(booking.ngay_tra).toLocaleDateString())}</td>
      <td>${renderStatusBadge(booking.trang_thai)}</td>
      <td>${actions}</td>
    `;
    adminBookingsBody.appendChild(row);
  });
};

const loadAdminBookings = async () => {
  if (!adminBookingsBody) return;
  try {
    const response = await apiGet('/admin/tat-ca-dat-phong');
    renderAdminBookings(response.data);
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

if (adminBookingsBody) {
  loadAdminBookings();
  adminBookingsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.action;
    if (!id || !action) return;
    try {
      if (action === 'confirm') {
        await apiPut(`/admin/confirm/${id}`, {});
        showToast('Xác nhận booking thành công', 'success');
      }
      if (action === 'checkin') {
        await apiPut(`/admin/checkin/${id}`, {});
        showToast('Check-in thành công', 'success');
      }
      if (action === 'checkout') {
        await apiPut(`/admin/checkout/${id}`, {});
        showToast('Check-out thành công', 'success');
      }
      loadAdminBookings();
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
}

const bookingForm = document.getElementById('booking-form');
if (bookingForm) {
  const params = parseQuery();
  const roomInput = document.getElementById('booking-room-id');
  if (params.room_id && roomInput) {
    roomInput.value = params.room_id;
  }
  bookingForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const phong_id = Number(document.getElementById('booking-room-id').value);
    const ngay_nhan = document.getElementById('booking-checkin').value;
    const ngay_tra = document.getElementById('booking-checkout').value;
    try {
      const result = await apiPost('/dat-phong', { phong_id, ngay_nhan, ngay_tra });
      showToast('Đặt phòng thành công. Chuyển sang thanh toán...', 'success');
      const bookingId = result.booking_id;
      window.location.href = `payments.html?booking_id=${bookingId}`;
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
}

export default { loadUserBookings, loadAdminBookings };
