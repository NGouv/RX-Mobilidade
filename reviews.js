const track = document.querySelector("#reviews-track");
const ratingElement = document.querySelector("#google-rating");
const countElement = document.querySelector("#reviews-count");
const statusElement = document.querySelector("#reviews-status");

function escapeText(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function renderReviews(reviews) {
  if (!track) return;
  const validReviews = (Array.isArray(reviews) ? reviews : [])
    .map((review) => ({
      name: typeof review?.name === "string" ? review.name.trim() : "",
      text: typeof review?.text === "string" ? review.text.trim() : "",
      rating: Number(review?.rating)
    }))
    .filter((review) => review.name && review.text && Number.isInteger(review.rating)
      && review.rating >= 1 && review.rating <= 5);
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
  track.setAttribute("aria-busy", "false");
  if (statusElement) {
    statusElement.textContent = validReviews.length ? "" : "Nenhuma avaliação publicada.";
    statusElement.hidden = Boolean(validReviews.length);
  }
  if (ratingElement) {
    if (validReviews.length) {
      const average = validReviews.reduce((sum, review) => sum + review.rating, 0) / validReviews.length;
      const filledStars = Math.round(average);
      ratingElement.textContent = `${average.toFixed(1).replace(".", ",")} ${"★".repeat(filledStars)}${"☆".repeat(5 - filledStars)}`;
    } else {
      ratingElement.textContent = "—";
    }
  }
  if (countElement) {
    countElement.textContent = validReviews.length
      ? `${validReviews.length} avaliações nesta lista`
      : "Nenhuma avaliação publicada";
  }
}

if (track) {
  fetch("/api/public-reviews", { headers: { Accept: "application/json" } })
    .then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível carregar as avaliações.");
      if (!Array.isArray(result.reviews)) throw new Error("A resposta de avaliações está em formato inválido.");
      return result.reviews;
    })
    .then(renderReviews)
    .catch((error) => {
      console.error("Could not load RX reviews.", error);
      track.innerHTML = "";
      track.setAttribute("aria-busy", "false");
      if (statusElement) {
        statusElement.textContent = "Não foi possível carregar as avaliações no momento.";
        statusElement.hidden = false;
      }
      if (ratingElement) ratingElement.textContent = "—";
      if (countElement) countElement.textContent = "Avaliações indisponíveis";
    });
}
