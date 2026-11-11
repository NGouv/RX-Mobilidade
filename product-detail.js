const detailContainer = document.querySelector("#product-detail-content");
const productSlug = new URLSearchParams(window.location.search).get("slug");
const selectedProduct = window.RX_PRODUCTS.find((product) => product.slug === productSlug);

if (selectedProduct) {
  document.title = `${selectedProduct.name} ${selectedProduct.label} — RX Mobilidade`;
  const conditionAndClassification = [selectedProduct.condition, selectedProduct.classification].filter(Boolean);
  detailContainer.innerHTML = `
    <div class="detail-image">
      <img src="${selectedProduct.image}" width="${selectedProduct.slug === "x13-eletrica-1000w" ? "1440" : "480"}" height="${selectedProduct.slug === "x13-eletrica-1000w" ? "1918" : "640"}" alt="${selectedProduct.imageAlt}">
      <span class="detail-image-caption">RX MOBILIDADE · SCOOTERS ELÉTRICAS</span>
    </div>
    <section class="detail-copy" aria-labelledby="detail-title">
      <p class="eyebrow"><span class="eyebrow-mark"></span> Conheça de perto</p>
      <h1 id="detail-title">${selectedProduct.name} <em>${selectedProduct.label}</em></h1>
      ${conditionAndClassification.length ? `<p class="detail-tags">${conditionAndClassification.join(" · ")}</p>` : ""}
      <p class="detail-description">${selectedProduct.description}</p>
      ${selectedProduct.highlights?.length ? `
        <h2 class="detail-section-title">Destaques</h2>
        <ul class="detail-highlights">${selectedProduct.highlights.map((highlight) => `<li>${highlight}</li>`).join("")}</ul>
      ` : ""}
      ${selectedProduct.specifications?.length ? `
        <h2 class="detail-section-title">Especificações</h2>
        <dl class="detail-specifications">${selectedProduct.specifications.map((specification) => `<div><dt>${specification.name}</dt><dd>${specification.value}</dd></div>`).join("")}</dl>
      ` : ""}
      <div class="product-rule"></div>
      <p class="test-drive">${selectedProduct.callout}</p>
      <a class="button button-gold detail-whatsapp" href="${selectedProduct.whatsapp}" target="_blank" rel="noopener noreferrer">
        Converse pelo WhatsApp <span class="arrow" aria-hidden="true">↗</span>
      </a>
      <p class="product-footnote">Consulte nossa equipe para mais informações.</p>
    </section>
  `;
} else {
  detailContainer.innerHTML = `
    <section class="detail-not-found">
      <p class="eyebrow"><span class="eyebrow-mark"></span> RX Mobilidade</p>
      <h1>Modelo não encontrado.</h1>
      <p>Volte ao catálogo para conhecer o modelo disponível.</p>
      <a class="button button-gold" href="index.html#modelos">Voltar ao catálogo <span class="arrow" aria-hidden="true">↗</span></a>
    </section>
  `;
}
