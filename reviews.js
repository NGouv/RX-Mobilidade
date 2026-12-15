const track = document.querySelector("#reviews-track");
const ratingElement = document.querySelector("#google-rating");

function escapeText(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function renderReviews(reviews) {
  if (!track) return;
  const unique = [];
  const seen = new Set();
  [...(window.RX_REVIEWS || []), ...reviews].forEach((review) => {
    const key = `${review.name}-${review.text}`;
    if (review.rating === 5 && review.text && !seen.has(key)) {
      seen.add(key);
      unique.push(review);
    }
  });
  if (!unique.length) {
    track.innerHTML = "";
    track.closest(".reviews-viewport").hidden = true;
    return;
  }
  const cards = unique.map((review) => `
    <article class="review-card">
      <div class="review-author">${review.photo ? `<img src="${escapeText(review.photo)}" alt="">` : `<span>${escapeText(review.name.charAt(0).toUpperCase())}</span>`}<div><strong>${escapeText(review.name)}</strong><b>★★★★★</b></div></div>
      <p>${escapeText(review.text)}</p>
      <footer><time>${escapeText(review.relativeTime || "")}</time><span class="google-g">G</span></footer>
    </article>
  `).join("");
  track.innerHTML = cards + cards;
}

async function loadReviews() {
  let apiReviews = [];
  let rating = null;
  try {
    const response = await fetch("/api/reviews");
    if (response.ok) {
      const data = await response.json();
      apiReviews = data.reviews || [];
      rating = data.rating;
    }
  } catch {}
  if (rating) ratingElement.textContent = `${String(rating).replace(".", ",")} ★★★★★`;
  renderReviews(apiReviews);
}

loadReviews();

const viewport = document.querySelector(".reviews-viewport");
if (viewport && track) {
  viewport.addEventListener("touchstart", () => track.style.animationPlayState = "paused", { passive: true });
  viewport.addEventListener("touchend", () => track.style.animationPlayState = "", { passive: true });
}
