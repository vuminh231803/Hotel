import { apiGet, apiPut, apiDelete, showToast, clearSession, getSessionUser, escapeHtml } from './api.js';

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    clearSession();
    window.location.href = '../login.html';
  });
}

const profileForm = document.getElementById('profile-form');
const userSearch = document.getElementById('user-search');
const usersTableBody = document.getElementById('users-table-body');

const loadProfile = async () => {
  if (!profileForm) return;
  try {
    const response = await apiGet('/auth/me');
    const user = response.user;
    document.getElementById('profile-name').value = user.ten;
    document.getElementById('profile-email').value = user.email;
    document.getElementById('profile-role').value = user.vai_tro;
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

if (profileForm) {
  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const response = await apiGet('/auth/me');
      const user = response.user;
      const ten = document.getElementById('profile-name').value.trim();
      await apiPut(`/users/${user.id}`, { ten });
      showToast('Cập nhật hồ sơ thành công', 'success');
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
  loadProfile();
}

const renderUsers = (users) => {
  if (!usersTableBody) return;
  usersTableBody.innerHTML = '';
  if (!users.length) {
    usersTableBody.innerHTML = '<tr><td colspan="7">Không có người dùng.</td></tr>';
    return;
  }
  users.forEach((user) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${user.id}</td>
      <td>${escapeHtml(user.ten)}</td>
      <td>${escapeHtml(user.email)}</td>
      <td>${escapeHtml(user.vai_tro)}</td>
      <td>${escapeHtml(user.hang_thanh_vien)}</td>
      <td>${escapeHtml(new Date(user.ngay_tao).toLocaleDateString())}</td>
      <td>
  <button class="btn btn-sm btn-outline-primary me-2"
          data-action="edit"
          data-id="${user.id}">
    Sửa
  </button>

  ${
    user.hang_thanh_vien === 'thuong'
      ? `
      <button class="btn btn-sm btn-outline-warning me-2"
              data-action="vip"
              data-id="${user.id}">
        Nâng VIP
      </button>
      `
      : ''
  }

  <button class="btn btn-sm btn-outline-danger"
          data-action="delete"
          data-id="${user.id}">
    Xóa
  </button>
</td>
    `;
    usersTableBody.appendChild(row);
  });
};

const loadAdminUsers = async () => {
  if (!usersTableBody) return;
  try {
    const response = await apiGet('/users');
    renderUsers(response.data);
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

if (usersTableBody) {
  loadAdminUsers();
  usersTableBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.action;
    if (action === 'edit') {
      const newName = prompt('Nhập tên mới:');
      if (!newName) return;
      try {
        await apiPut(`/users/${id}`, { ten: newName });
        showToast('Cập nhật user thành công', 'success');
        loadAdminUsers();
      } catch (error) {
        showToast(error.message, 'danger');
      }
    }
    if (action === 'vip') {

  if (!confirm('Nâng người dùng này lên VIP?'))
    return;

  try {

    await apiPut(`/admin/len-vip/${id}`);

    showToast(
      'Nâng cấp VIP thành công',
      'success'
    );

    loadAdminUsers();

  } catch (error) {

    showToast(
      error.message,
      'danger'
    );

  }
}
    if (action === 'delete') {
      if (!confirm('Bạn có chắc muốn xóa user này?')) return;
      try {
        await apiDelete(`/users/${id}`);
        showToast('Xóa user thành công', 'success');
        loadAdminUsers();
      } catch (error) {
        showToast(error.message, 'danger');
      }
    }
  });
}

if (userSearch) {
  userSearch.addEventListener('input', async () => {
    const term = userSearch.value.trim().toLowerCase();
    try {
      const response = await apiGet('/users');
      const filtered = response.data.filter((user) =>
        user.ten.toLowerCase().includes(term) || user.email.toLowerCase().includes(term)
      );
      renderUsers(filtered);
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
}

export default { loadProfile, loadAdminUsers };
