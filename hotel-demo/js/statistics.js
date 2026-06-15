import { apiGet, showToast, escapeHtml } from './api.js';

// Protect admin statistics page
(() => {
  try {
    const userRaw = localStorage.getItem('hotel_demo_user');
    const user = userRaw ? JSON.parse(userRaw) : null;
    if (!user || user.vai_tro !== 'admin') {
      showToast('Bạn cần đăng nhập bằng tài khoản admin', 'warning');
      setTimeout(() => { window.location.href = '../login.html'; }, 800);
    }
  } catch (e) {}
})();

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('hotel_demo_token');
    localStorage.removeItem('hotel_demo_user');
    window.location.href = '../login.html';
  });
}

const dashboardCards = document.getElementById('dashboard-cards');
const revenueCanvas = document.getElementById('revenueChart');
const bookingsCanvas = document.getElementById('bookingsChart');
const topUsersList = document.getElementById('top-users-list');

const numericFormat = (value) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value);

const renderCards = (counts) => {
  if (!dashboardCards) return;
  dashboardCards.innerHTML = '';
  const items = [
    { title: 'Tổng user', value: counts.users },
    { title: 'Tổng phòng', value: counts.rooms },
    { title: 'Tổng booking', value: counts.bookings },
    { title: 'Tổng thanh toán thành công', value: counts.payments },
    { title: 'Doanh thu', value: numericFormat(counts.revenue || 0) }
  ];
  items.forEach((item) => {
    const col = document.createElement('div');
    col.className = 'col-md-6 col-xl-4';
    col.innerHTML = `
      <div class="card admin-card p-4 h-100">
        <h6 class="text-uppercase text-muted mb-2">${escapeHtml(item.title)}</h6>
        <h3>${escapeHtml(item.value)}</h3>
      </div>
    `;
    dashboardCards.appendChild(col);
  });
};

const createChart = (canvas, labels, data, label, color) => {
  if (!canvas) return;
  // Destroy chart cũ nếu có (tránh chart.js leak khi reload)
  const existing = Chart.getChart(canvas);
  if (existing) existing.destroy();

  new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label,
        data,
        borderColor: color,
        backgroundColor: `${color}33`,
        tension: 0.3,
        fill: true,
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } }
    }
  });
};

const renderTopUsers = (users) => {
  if (!topUsersList) return;
  topUsersList.innerHTML = '';
  if (!users.length) {
    topUsersList.innerHTML = '<div class="alert alert-warning">Không có dữ liệu top khách hàng.</div>';
    return;
  }
  const list = document.createElement('div');
  list.className = 'list-group';
  users.forEach((user) => {
    const item = document.createElement('div');
    item.className = 'list-group-item d-flex justify-content-between align-items-center';
    item.innerHTML = `
      <div>
        <strong>${escapeHtml(user.ten)}</strong><br>
        <small>${escapeHtml(user.email)}</small>
      </div>
      <span class="badge bg-primary">${numericFormat(user.tong_chi_tieu || 0)}</span>
    `;
    list.appendChild(item);
  });
  topUsersList.appendChild(list);
};

const safeGet = async (path) => {
  try {
    return { ok: true, data: await apiGet(path) };
  } catch (e) {
    console.warn(`API ${path} failed:`, e.message);
    return { ok: false, error: e.message };
  }
};

const loadAdminStatistics = async () => {
  try {
    // Dùng Promise.allSettled để 1 API lỗi không block các API khác
    const results = await Promise.allSettled([
      safeGet('/users'),
      safeGet('/phong'),
      safeGet('/admin/tat-ca-dat-phong'),
      safeGet('/thanh-toan/tat-ca'),
      safeGet('/admin/doanh-thu'),
      safeGet('/admin/thanh-toan/thong-ke'),  // ← endpoint riêng, không trùng :id
      safeGet('/admin/top-users')
    ]);

    const get = (i) => results[i].status === 'fulfilled' ? results[i].value : { ok: false };
    const usersResp = get(0);
    const roomsResp = get(1);
    const bookingsResp = get(2);
    const paymentsResp = get(3);
    const revenueTotalsResp = get(4);
    const revenueChartResp = get(5);
    const topUsersResp = get(6);

    // Đếm số payment có trạng thái 'da_thanh_toan' (thành công)
    const successPayments = (paymentsResp.ok && Array.isArray(paymentsResp.data?.data))
      ? paymentsResp.data.data.filter(p => p.trang_thai === 'da_thanh_toan').length
      : 0;

    const counts = {
      users: usersResp.ok ? (usersResp.data.count || usersResp.data.data?.length || 0) : 0,
      rooms: roomsResp.ok ? (roomsResp.data.count || roomsResp.data.data?.length || 0) : 0,
      bookings: bookingsResp.ok ? (bookingsResp.data.count || bookingsResp.data.data?.length || 0) : 0,
      payments: successPayments,
      revenue: revenueTotalsResp.ok ? (revenueTotalsResp.data.data?.tong_doanh_thu || 0) : 0
    };
    renderCards(counts);

    // Biểu đồ doanh thu
    if (revenueChartResp.ok && revenueChartResp.data.daily_revenue) {
      const labels = revenueChartResp.data.daily_revenue.map((item) => new Date(item.ngay).toLocaleDateString());
      const values = revenueChartResp.data.daily_revenue.map((item) => Number(item.tong_tien));
      createChart(revenueCanvas, labels.reverse(), values.reverse(), 'Doanh thu', '#0d6efd');
    } else if (revenueCanvas) {
      // Fallback: nếu không có daily revenue, dùng summary
      const ctx = revenueCanvas.getContext('2d');
      ctx.fillText('Chưa có dữ liệu doanh thu', 10, 50);
    }

    // Biểu đồ booking
    if (bookingsResp.ok && bookingsResp.data.data) {
      const monthCounts = {};
      bookingsResp.data.data.forEach((item) => {
        const month = new Date(item.ngay_tao).toLocaleString('vi-VN', { month: '2-digit', year: 'numeric' });
        monthCounts[month] = (monthCounts[month] || 0) + 1;
      });
      const labels = Object.keys(monthCounts);
      const values = Object.values(monthCounts);
      createChart(bookingsCanvas, labels, values, 'Booking', '#198754');
    }

    if (topUsersResp.ok) {
      renderTopUsers(topUsersResp.data.data || []);
    }
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

loadAdminStatistics();

export default { loadAdminStatistics };
