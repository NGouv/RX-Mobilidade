const track = document.querySelector("#reviews-track");
const ratingElement = document.querySelector("#google-rating");
const countElement = document.querySelector("#reviews-count");

function escapeText(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function renderReviews(reviews) {
  if (!track) return;
  const validReviews = reviews.filter((review) => review.rating === 5 && review.name && review.text);
  const cards = validReviews.map((review) => `
    <article class="review-card">
      <header class="review-author">
        <span class="review-avatar" aria-hidden="true">${escapeText(review.name.charAt(0).toUpperCase())}</span>
        <div>
          <strong>${escapeText(review.name)}</strong>
          <span class="review-stars" role="img" aria-label="5 de 5 estrelas">★★★★★</span>
        </div>
      </header>
      <p>${escapeText(review.text)}</p>
    </article>
  `).join("");

  track.innerHTML = cards
    ? `<div class="review-group">${cards}</div><div class="review-group" aria-hidden="true">${cards}</div>`
    : "";
  if (ratingElement) ratingElement.textContent = "5,0 ★★★★★";
  if (countElement) countElement.textContent = `${validReviews.length} avaliações nesta lista`;
}

renderReviews(window.RX_REVIEWS || []);
