const detailContainer = document.querySelector("#product-detail-content");
const productSlug = new URLSearchParams(window.location.search).get("slug");

function escapeDetailText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function getWhatsAppUrl(product, message) {
  const fallback = "https://wa.me/message/3YJ4QPPL6SRSH1";
  const candidate = product.whatsapp_url || window.RX_SETTINGS.whatsapp_url || fallback;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || !["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(url.hostname)) {
      return fallback;
    }
    url.searchParams.set("text", message);
    return url.toString();
  } catch {
    return fallback;
  }
}

function renderProduct(product) {
  document.title = `${product.name} ${product.label || ""} — RX Mobilidade`;
  const modelName = `${product.name} ${product.label || ""}`.trim();
  const infoUrl = getWhatsAppUrl(product, `Olá! Vi a ${modelName} no site e quero saber mais.`);
  const testUrl = getWhatsAppUrl(product, `Olá! Quero saber mais sobre a ${modelName}.`);
  const photos = product.gallery?.length
    ? product.gallery
    : (product.photos || []).map((url) => ({ url, alt: product.imageAlt }));
  const specs = product.specifications || [];
  const tags = [product.condition, product.classification, product.is_available ? "" : "Indisponível"].filter(Boolean);
  const differentials = product.differentials || [];
  const highlights = product.highlights || [];
  const paymentText = product.callout || window.RX_SETTINGS.catalog_payment_text || "Até 18x no cartão, Pix ou dinheiro.";
  const paymentMethods = product.payments || [];

  detailContainer.innerHTML = `
    <div class="detail-gallery">
      <button class="detail-image" type="button" aria-label="Ampliar foto de ${escapeDetailText(modelName)}"><img src="${escapeDetailText(photos[0]?.url || product.image || "")}" alt="${escapeDetailText(photos[0]?.alt || product.imageAlt || modelName)}"></button>
      ${photos.length > 1 ? `<div class="detail-thumbnails">${photos.map((photo, index) => `<button type="button" data-photo-index="${index}" class="${index === 0 ? "is-active" : ""}" aria-label="Ver foto ${index + 1}"><img src="${escapeDetailText(photo.url)}" alt="Miniatura ${index + 1} de ${escapeDetailText(modelName)}" loading="lazy"></button>`).join("")}</div>` : ""}
    </div>
    <section class="detail-copy" aria-labelledby="detail-title">
      <p class="eyebrow"><span class="eyebrow-mark"></span> Conheça de perto</p>
      <h1 id="detail-title">${escapeDetailText(product.name)} <em>${escapeDetailText(product.label || "")}</em></h1>
      ${tags.length ? `<p class="detail-tags">${tags.map(escapeDetailText).join(" · ")}</p>` : ""}
      <div class="detail-purchase">
        ${product.short_description ? `<p class="detail-description">${escapeDetailText(product.short_description)}</p>` : ""}
        ${product.description && product.description !== product.short_description ? `<p class="detail-description">${escapeDetailText(product.description)}</p>` : ""}
        <p class="detail-price">${escapeDetailText(product.price || product.price_text || "Consulte")}</p>
        <div class="detail-colors" aria-label="Cores disponíveis">${(product.colors || ["Consulte cores"]).map((color) => `<span title="${escapeDetailText(color)}"><i aria-hidden="true"></i>${escapeDetailText(color)}</span>`).join("")}</div>
        <a class="button button-gold detail-whatsapp" href="${escapeDetailText(infoUrl)}" target="_blank" rel="noopener noreferrer">Quero essa no WhatsApp <span class="arrow" aria-hidden="true">↗</span></a>
      </div>
      ${specs.length ? `<h2 class="detail-section-title">Especificações</h2><dl class="detail-specifications">${specs.map((spec) => `<div><dt>${escapeDetailText(spec.name)}</dt><dd>${escapeDetailText(spec.value)}</dd></div>`).join("")}</dl>` : ""}
      ${highlights.length ? `
        <div class="detail-highlights-block">
          <h2 class="detail-section-title">Destaques</h2>
          <ul class="detail-highlights">${highlights.map((highlight) => `<li>${escapeDetailText(highlight)}</li>`).join("")}</ul>
        </div>
      ` : ""}
      ${differentials.length ? `
        <div class="detail-reasons">
          <h2>${escapeDetailText(product.differentialsTitle || "Por que escolher")}</h2>
          <ul>${differentials.map((item, index) => `<li><b>${String(index + 1).padStart(2, "0")}</b><span>${escapeDetailText(item)}</span></li>`).join("")}</ul>
        </div>
      ` : ""}
      <div class="detail-payment">
        ${product.commercial_notes ? `<p class="detail-description">${escapeDetailText(product.commercial_notes)}</p>` : ""}
        <p class="payment-callout">${escapeDetailText(paymentText)}</p>
        ${paymentMethods.length ? `<ul class="detail-payment-methods">${paymentMethods.map((method) => `<li>${escapeDetailText(method)}</li>`).join("")}</ul>` : ""}
        <a class="button button-outline" href="${escapeDetailText(testUrl)}" target="_blank" rel="noopener noreferrer">Falar sobre pagamento <span class="arrow" aria-hidden="true">↗</span></a>
      </div>
    </section>
  `;

  const mainImage = detailContainer.querySelector(".detail-image img");
  detailContainer.querySelectorAll(".detail-thumbnails button").forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const photo = photos[Number(thumb.dataset.photoIndex)];
      mainImage.src = photo.url;
      mainImage.alt = photo.alt || modelName;
      detailContainer.querySelectorAll(".detail-thumbnails button").forEach((item) => item.classList.remove("is-active"));
      thumb.classList.add("is-active");
    });
  });
  detailContainer.querySelector(".detail-image").addEventListener("click", () => {
    if (mainImage.requestFullscreen) mainImage.requestFullscreen();
  });

  const others = window.RX_PRODUCTS.filter((item) => item.slug !== product.slug);
  if (others.length) {
    const otherSection = document.createElement("section");
    otherSection.className = "other-models";
    otherSection.innerHTML = `<h2>Outros modelos</h2><div class="product-list has-multiple other-models-grid">${others.map((item, index) => window.renderProductCard(item, index)).join("")}</div>`;
    detailContainer.after(otherSection);
    otherSection.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible"));
  }

  const mobileBar = document.createElement("a");
  mobileBar.className = "detail-mobile-whatsapp";
  mobileBar.href = infoUrl;
  mobileBar.target = "_blank";
  mobileBar.rel = "noopener noreferrer";
  mobileBar.innerHTML = "Quero essa no WhatsApp <span class=\"arrow\" aria-hidden=\"true\">↗</span>";
  document.body.append(mobileBar);
}

function renderNotFound() {
  detailContainer.innerHTML = `
    <section class="detail-not-found">
      <p class="eyebrow"><span class="eyebrow-mark"></span> RX Mobilidade</p>
      <h1>Modelo não encontrado.</h1>
      <p>Volte ao catálogo para conhecer os modelos disponíveis.</p>
      <a class="button button-gold" href="catalog.html">Voltar ao catálogo <span class="arrow" aria-hidden="true">↗</span></a>
    </section>
  `;
}

detailContainer.innerHTML = '<p class="detail-loading">Carregando informações do modelo...</p>';
window.loadRxProducts()
  .then((products) => {
    const selectedProduct = products.find((product) => product.slug === productSlug);
    if (selectedProduct) renderProduct(selectedProduct);
    else renderNotFound();
  })
  .catch((error) => {
    console.error("Could not load RX product details.", error);
    detailContainer.innerHTML = `
      <section class="detail-not-found">
        <p class="eyebrow"><span class="eyebrow-mark"></span> RX Mobilidade</p>
        <h1>Não foi possível carregar este modelo.</h1>
        <p>Tente novamente mais tarde ou fale com a nossa equipe.</p>
        <a class="button button-gold" href="catalog.html">Voltar ao catálogo <span class="arrow" aria-hidden="true">↗</span></a>
      </section>
    `;
  });
