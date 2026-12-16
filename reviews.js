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
  const validReviews = reviews.filter((review) => review.rating >= 1 && review.rating <= 5 && review.name && review.text);
  const cards = validReviews.map((review) => `
    <article class="review-card">
      <header class="review-author">
        <span class="review-avatar" aria-hidden="true">${escapeText(review.name.charAt(0).toUpperCase())}</span>
        <div>
          <strong>${escapeText(review.name)}</strong>
          <span class="review-stars" role="img" aria-label="${review.rating} de 5 estrelas">${"★".repeat(review.rating)}</span>
        </div>
      </header>
      <p>${escapeText(review.text)}</p>
    </article>
  `).join("");

  track.innerHTML = cards
    ? `<div class="review-group">${cards}</div><div class="review-group" aria-hidden="true">${cards}</div>`
    : "";
  ratingElement.textContent = validReviews.length
    ? `${(validReviews.reduce((sum, review) => sum + review.rating, 0) / validReviews.length).toFixed(1).replace(".", ",")} ★★★★★`
    : "—";
  countElement.textContent = `${validReviews.length} avaliações nesta lista`;
}

if (track) {
  fetch("/api/public-reviews", { headers: { Accept: "application/json" } })
    .then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível carregar as avaliações.");
      return result.reviews;
    })
    .then(renderReviews)
    .catch((error) => {
      console.error("Could not load RX reviews.", error);
      track.innerHTML = '<p class="product-empty">Não foi possível carregar as avaliações no momento.</p>';
      ratingElement.textContent = "—";
      countElement.textContent = "Avaliações indisponíveis";
    });
}
