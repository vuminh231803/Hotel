import { apiGet, apiPost, apiPut, apiDelete, showToast, formatMoney, escapeHtml } from './api.js';

// Ensure only admin users can access admin pages
(() => {
  try {
    const userRaw = localStorage.getItem('hotel_demo_user');
    const user = userRaw ? JSON.parse(userRaw) : null;
    if (!user || user.vai_tro !== 'admin') {
      showToast('Bạn cần đăng nhập bằng tài khoản admin', 'warning');
      setTimeout(() => { window.location.href = '../login.html'; }, 800);
    }
  } catch (e) {
    // ignore parsing errors and let page try to load (it will fail on API calls)
  }
})();

const adminBody = document.getElementById('admin-rooms-body');
const openRoomModalBtn = document.getElementById('open-room-modal');
const roomModalEl = document.getElementById('roomModal');
let roomModal;

const roomForm = document.getElementById('room-form');

const renderAdminRooms = (rooms) => {
  if (!adminBody) return;
  adminBody.innerHTML = '';
  if (!rooms || rooms.length === 0) {
    adminBody.innerHTML = '<tr><td colspan="6">Không có phòng.</td></tr>';
    return;
  }
  rooms.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.id}</td>
      <td>${escapeHtml(r.ten_phong)}</td>
      <td>${formatMoney(r.gia)}</td>
      <td>${escapeHtml(r.loai)}</td>
      <td>${escapeHtml(new Date(r.ngay_tao).toLocaleString())}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary me-1" data-action="edit" data-id="${r.id}">Sửa</button>
        <button class="btn btn-sm btn-outline-danger" data-action="delete" data-id="${r.id}">Xóa</button>
      </td>
    `;
    adminBody.appendChild(tr);
  });
};

export const loadAdminRooms = async () => {
  try {
    const resp = await apiGet('/phong');
    renderAdminRooms(resp.data || []);
  } catch (err) {
    showToast(err.message, 'danger');
  }
};

const openModal = () => {
  if (!roomModal) roomModal = new bootstrap.Modal(roomModalEl);
  // reset form
  roomForm.reset();
  document.getElementById('room-id').value = '';
  roomModal.show();
};

const fillForm = (room) => {
  document.getElementById('room-id').value = room.id;
  document.getElementById('room-name').value = room.ten_phong || '';
  document.getElementById('room-price').value = room.gia || '';
  document.getElementById('room-type').value = room.loai || 'thuong';
  if (!roomModal) roomModal = new bootstrap.Modal(roomModalEl);
  roomModal.show();
};

if (openRoomModalBtn) {
  openRoomModalBtn.addEventListener('click', openModal);
}

if (adminBody) {
  adminBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (action === 'edit') {
      try {
        const resp = await apiGet(`/phong/${id}`);
        fillForm(resp.data || {});
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
    if (action === 'delete') {
      if (!confirm('Bạn có chắc muốn xóa phòng này?')) return;
      try {
        await apiDelete(`/phong/${id}`);
        showToast('Xóa phòng thành công', 'success');
        loadAdminRooms();
      } catch (err) {
        showToast(err.message, 'danger');
      }
    }
  });
}

if (roomForm) {
  roomForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('room-id').value;
    const ten_phong = document.getElementById('room-name').value.trim();
    const gia = Number(document.getElementById('room-price').value);
    const loai = document.getElementById('room-type').value;
    try {
      if (id) {
        await apiPut(`/phong/${id}`, { ten_phong, gia, loai });
        showToast('Cập nhật phòng thành công', 'success');
      } else {
        await apiPost('/phong', { ten_phong, gia, loai });
        showToast('Tạo phòng thành công', 'success');
      }
      if (roomModal) roomModal.hide();
      loadAdminRooms();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });
}

// Auto load when module is imported
loadAdminRooms();

export default { loadAdminRooms };
