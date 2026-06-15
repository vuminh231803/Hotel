import { apiGet, apiPost, apiPut, showToast, escapeHtml } from './api.js';

// Admin pages require admin role
(() => {
  try {
    const userRaw = localStorage.getItem('hotel_demo_user');
    const user = userRaw ? JSON.parse(userRaw) : null;
    // Only run admin-specific loads if user is admin; for non-admin views we'll allow client history loading
    if (document.getElementById('admin-payments-body') && (!user || user.vai_tro !== 'admin')) {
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

const paymentForm = document.getElementById('payment-form');
const paymentHistory = document.getElementById('payment-history');
const adminPaymentsBody = document.getElementById('admin-payments-body');
const paymentBookingIdInput = document.getElementById('payment-booking-id');
const paymentBookingIdWrapper = paymentBookingIdInput ? paymentBookingIdInput.closest('.mb-3') : null;

const renderPaymentHistory = (payments) => {
  if (!paymentHistory) return;
  paymentHistory.innerHTML = '';
  if (!payments.length) {
    paymentHistory.innerHTML = '<div class="alert alert-warning">Chưa có giao dịch thanh toán.</div>';
    return;
  }
  payments.forEach((payment) => {
    const card = document.createElement('div');
    card.className = 'card mb-3';
    card.innerHTML = `
      <div class="card-body">
        <div class="d-flex justify-content-between mb-2">
          <div><strong>Booking ${escapeHtml(payment.booking_id)}</strong></div>
          <span class="badge bg-${payment.trang_thai === 'da_thanh_toan' ? 'success' : payment.trang_thai === 'dang_xu_ly' ? 'warning' : 'danger'}">${escapeHtml(payment.trang_thai)}</span>
        </div>
        <p>Số tiền: ${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(payment.so_tien)}</p>
        <p>Phương thức: ${escapeHtml(payment.phuong_thuc_thanh_toan)}</p>
        <p>Thời gian: ${escapeHtml(new Date(payment.thoi_gian_tao).toLocaleString())}</p>
      </div>
    `;
    paymentHistory.appendChild(card);
  });
};

const loadPaymentHistory = async () => {
  if (!paymentHistory) return;
  try {
    // Use explicit 'lich-su' endpoint to avoid ambiguous param routing on the backend
    const response = await apiGet('/thanh-toan/lich-su');
    renderPaymentHistory(response.data);
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

const setDefaultBookingId = async () => {
  const params = new URLSearchParams(window.location.search);
  const bookingId = params.get('booking_id');

  if (bookingId) {
    // Set value trên input hiện tại TRƯỚC, rồi mới replace innerHTML wrapper
    // (nếu replace trước, biến paymentBookingIdInput trỏ tới node đã bị gỡ khỏi DOM)
    paymentBookingIdInput.value = bookingId;
    paymentBookingIdInput.readOnly = true;
    if (paymentBookingIdWrapper) {
      paymentBookingIdWrapper.innerHTML = `
        <label class="form-label">Booking ID</label>
        <input type="text" id="payment-booking-id" class="form-control" value="${escapeHtml(bookingId)}" readonly>
        <div class="form-text">Sử dụng booking vừa tạo để thanh toán tự động.</div>
      `;
    }
    return;
  }

  try {
    const response = await apiGet('/dat-phong/cua-toi');
    const bookings = response.data || [];
    if (!bookings.length) {
      if (paymentBookingIdWrapper) {
        paymentBookingIdWrapper.innerHTML = '<div class="alert alert-warning">Bạn chưa có booking nào để thanh toán.</div>';
      }
      if (paymentBookingIdInput) paymentBookingIdInput.required = false;
      return;
    }

    const latestBooking = bookings[0];
    paymentBookingIdInput.value = latestBooking.id;
    paymentBookingIdInput.readOnly = true;
    if (paymentBookingIdWrapper) {
      paymentBookingIdWrapper.innerHTML = `
        <label class="form-label">Booking ID</label>
        <input type="text" id="payment-booking-id" class="form-control" value="${escapeHtml(latestBooking.id)}" readonly>
        <div class="form-text">Thanh toán cho booking mới nhất: #${escapeHtml(latestBooking.id)} (${escapeHtml(latestBooking.ten_phong)})</div>
      `;
    }
  } catch (error) {
    showToast('Không thể lấy booking mặc định.', 'warning');
  }
};

if (paymentForm) {
  setDefaultBookingId();
  paymentForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const bookingField = document.getElementById('payment-booking-id');
    const booking_id = bookingField ? Number(bookingField.value) : null;
    const phuong_thuc_thanh_toan = document.getElementById('payment-method').value;
    if (!booking_id) {
      showToast('Vui lòng chọn hoặc tạo booking trước khi thanh toán.', 'warning');
      return;
    }
    try {
      const response = await apiPost('/thanh-toan', { booking_id, phuong_thuc_thanh_toan });
      showToast(response.message, 'success');
      if (response.payment_url) {
  window.location.href = response.payment_url;
}
      loadPaymentHistory();
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
  loadPaymentHistory();
}

const renderAdminPayments = (payments) => {
  if (!adminPaymentsBody) return;
  adminPaymentsBody.innerHTML = '';
  if (!payments.length) {
    adminPaymentsBody.innerHTML = '<tr><td colspan="6">Không có thanh toán.</td></tr>';
    return;
  }
  payments.forEach((payment) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${payment.id}</td>
      <td>${escapeHtml(payment.booking_id)}</td>
      <td>${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(payment.so_tien)}</td>
      <td>${escapeHtml(payment.phuong_thuc_thanh_toan)}</td>
      <td>${escapeHtml(payment.trang_thai)}</td>
      <td>${escapeHtml(new Date(payment.thoi_gian_tao).toLocaleString())}</td>
    `;
    adminPaymentsBody.appendChild(row);
  });
};

const loadAdminPayments = async () => {
  if (!adminPaymentsBody) return;
  try {
    // Call admin endpoint via admin routes
    const response = await apiGet('/admin/thanh-toan');
    renderAdminPayments(response.data);
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

if (adminPaymentsBody) {
  loadAdminPayments();
  adminPaymentsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.action;
    if (!id || !action) return;
    try {
      let status = 'da_thanh_toan';
      if (action === 'fail') status = 'that_bai';
      await apiPut(`/thanh-toan/${id}`, { trang_thai: status });
      showToast('Cập nhật thanh toán thành công', 'success');
      loadAdminPayments();
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
}
const handleStripeReturn = async () => {
  const params = new URLSearchParams(window.location.search);
  const session_id = params.get('session_id');

  if (!session_id) return;

  try {
    const res = await fetch('http://localhost:3002/api/thanh-toan/xac-nhan', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + localStorage.getItem('hotel_demo_token')
      },
      body: JSON.stringify({ session_id })
    });

    const data = await res.json();

    if (data.success) {
      alert('Thanh toán thành công ✅');
      loadPaymentHistory(); // reload UI
    }

    // xóa query param
    window.history.replaceState({}, document.title, window.location.pathname);

  } catch (err) {
    console.error(err);
  }
};
handleStripeReturn();
export default { handleStripeReturn, loadPaymentHistory, loadAdminPayments };
