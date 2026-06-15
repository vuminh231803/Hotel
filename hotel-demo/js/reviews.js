import { apiGet, apiPost, apiDelete, showToast, escapeHtml } from './api.js';

const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('hotel_demo_token');
    localStorage.removeItem('hotel_demo_user');
    window.location.href = '../login.html';
  });
}

const reviewForm = document.getElementById('review-form');
const reviewList = document.getElementById('review-list');
const adminReviewsBody = document.getElementById('admin-reviews-body');

const parseQuery = () => Object.fromEntries(new URLSearchParams(window.location.search));

const renderReviewItems = (reviews) => {
  if (!reviewList) return;
  reviewList.innerHTML = '';
  if (!reviews.length) {
    reviewList.innerHTML = '<div class="alert alert-warning">Chưa có đánh giá nào.</div>';
    return;
  }
  reviews.forEach((review) => {
    const card = document.createElement('div');
    card.className = 'card mb-3';
    card.innerHTML = `
      <div class="card-body">
        <div class="d-flex justify-content-between mb-2">
          <strong>Phòng ${escapeHtml(review.phong_id)}</strong>
          <span class="badge bg-primary">${escapeHtml(review.so_sao)} sao</span>
        </div>
        <p>${escapeHtml(review.binh_luan)}</p>
        <div class="mb-3">
          <a href="room-detail.html?id=${encodeURIComponent(review.phong_id)}" class="btn btn-sm btn-outline-primary">Xem chi tiết phòng</a>
        </div>
        <p class="text-muted mb-0">${escapeHtml(new Date(review.ngay_tao).toLocaleString())}</p>
      </div>
    `;
    reviewList.appendChild(card);
  });
};

if (reviewForm) {
  reviewForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const phong_id = Number(document.getElementById('review-room-id').value);
    const so_sao = Number(document.getElementById('review-rating').value);
    const binh_luan = document.getElementById('review-note').value.trim();
    try {
      await apiPost('/danh-gia', { phong_id, so_sao, binh_luan });
      showToast('Gửi đánh giá thành công', 'success')
      reviewForm.reset();
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
  const params = parseQuery();
  if (params.room_id) {
    document.getElementById('review-room-id').value = params.room_id;
  }
}

const loadRoomReviews = async () => {
  if (!reviewList) return;
  const params = parseQuery();
  const room_id = params.room_id || '1';
  try {
    const response = await apiGet(`/danh-gia/phong/${room_id}`);
    renderReviewItems(response.data);
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

const renderAdminReviews = (reviews) => {
  if (!adminReviewsBody) return;
  adminReviewsBody.innerHTML = '';
  if (!reviews.length) {
    adminReviewsBody.innerHTML = '<tr><td colspan="6">Không có đánh giá.</td></tr>';
    return;
  }
  reviews.forEach((review) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${review.id}</td>
      <td>${escapeHtml(review.phong_id)}</td>
      <td>${escapeHtml(review.binh_luan)}</td>
      <td>${escapeHtml(review.so_sao)}</td>
      <td>${escapeHtml(new Date(review.ngay_tao).toLocaleString())}</td>
      <td>
        <button class="btn btn-sm btn-outline-danger" data-id="${review.id}">Xóa</button>
      </td>
    `;
    adminReviewsBody.appendChild(row);
  });
};

const loadAdminReviews = async () => {
  if (!adminReviewsBody) return;
  try {
    const response = await apiGet('/danh-gia');
    renderAdminReviews(response.data);
  } catch (error) {
    showToast(error.message, 'danger');
  }
};

if (adminReviewsBody) {
  loadAdminReviews();
  adminReviewsBody.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = button.dataset.id;
    if (!confirm('Bạn có chắc muốn xóa đánh giá này?')) return;
    try {
      await apiDelete(`/danh-gia/${id}`);
      showToast('Xóa đánh giá thành công', 'success');
      loadAdminReviews();
    } catch (error) {
      showToast(error.message, 'danger');
    }
  });
}

loadRoomReviews();

export default { loadRoomReviews, loadAdminReviews };
