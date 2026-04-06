/* =====================================================
   TISH STORE — Review Counts Sync
   Обновляет счётчик отзывов и рейтинг под товарами
===================================================== */

const ReviewCounts = (() => {

  // Получить счётчики с сервера
  async function fetchCounts() {
    try {
      const res = await fetch('/api/review-counts');
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          localStorage.setItem('tish_review_counts', JSON.stringify(json.counts));
          return json.counts;
        }
      }
    } catch(e) {}
    // Fallback к localStorage
    const local = localStorage.getItem('tish_review_counts');
    return local ? JSON.parse(local) : {};
  }

  // Пересчитать счётчики локально и отправить на сервер
  function recalculate() {
    const profile = JSON.parse(localStorage.getItem('tish_profile') || '{}');
    const reviews = profile.reviews || [];
    const approvedReviews = reviews.filter(r => !r.status || r.status === 'approved');

    const counts = {};
    approvedReviews.forEach(r => {
      const keys = [
        String(r.productId || ''),
        String(r.product || ''),
        String(r.orderId || '')
      ].filter(k => k && k !== 'NaN' && k !== 'undefined' && k !== '');

      keys.forEach(key => {
        if (!counts[key]) counts[key] = { count: 0, totalRating: 0, ratings: [] };
        counts[key].count++;
        counts[key].totalRating += (r.rating || 5);
        counts[key].ratings.push(r.rating || 5);
      });
    });

    Object.values(counts).forEach(data => {
      data.avgRating = data.count > 0 ? (data.totalRating / data.count).toFixed(1) : '5.0';
    });

    localStorage.setItem('tish_review_counts', JSON.stringify(counts));

    // Синхронизируем на сервер
    fetch('/api/data/tish_review_counts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: counts })
    }).catch(() => {});

    return counts;
  }

  // Применить счётчики к DOM элементам карточек товаров
  function applyCounts(counts) {
    if (!counts) return;

    // Обновляем все карточки товаров в каталоге
    document.querySelectorAll('[data-product-id]').forEach(card => {
      const productId = card.dataset.productId;
      const data = counts[productId] || counts[String(productId)] || null;

      const ratingEl = card.querySelector('[data-review-rating]');
      const countEl = card.querySelector('[data-review-count]');
      const starsEl = card.querySelector('[data-review-stars]');

      if (data && data.count > 0) {
        if (ratingEl) ratingEl.textContent = data.avgRating;
        if (countEl) countEl.textContent = data.count;
        if (starsEl) {
          starsEl.style.display = '';
          renderStars(starsEl, parseFloat(data.avgRating));
        }
        // Показываем блок с рейтингом
        const ratingBlock = card.querySelector('.product-rating, [data-rating-block]');
        if (ratingBlock) ratingBlock.style.display = '';
      }
    });
  }

  function renderStars(container, rating) {
    const stars = Math.round(rating);
    container.innerHTML = Array.from({length: 5}, (_, i) =>
      `<svg viewBox="0 0 24 24" width="12" height="12" style="fill:${i < stars ? '#f59e0b' : 'none'};stroke:#f59e0b;stroke-width:2;">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
      </svg>`
    ).join('');
  }

  // Инициализация — загрузка и применение
  async function init() {
    const counts = await fetchCounts();
    applyCounts(counts);

    // Наблюдаем за изменениями DOM (для динамически добавляемых карточек)
    const observer = new MutationObserver(() => {
      const localCounts = JSON.parse(localStorage.getItem('tish_review_counts') || '{}');
      applyCounts(localCounts);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Вызывается после одобрения/отклонения отзыва
  function onReviewStatusChanged() {
    const counts = recalculate();
    applyCounts(counts);

    // Также обновить через API
    fetch('/api/review-counts').then(r => r.json()).then(json => {
      if (json.success) {
        localStorage.setItem('tish_review_counts', JSON.stringify(json.counts));
        applyCounts(json.counts);
      }
    }).catch(() => {});
  }

  return { init, fetchCounts, recalculate, applyCounts, onReviewStatusChanged };
})();

// Автозапуск
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => ReviewCounts.init());
} else {
  ReviewCounts.init();
}