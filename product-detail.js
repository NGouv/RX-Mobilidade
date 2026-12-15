const detailContainer = document.querySelector("#product-detail-content");
const productSlug = new URLSearchParams(window.location.search).get("slug");
const selectedProduct = window.RX_PRODUCTS.find((product) => product.slug === productSlug);

if (selectedProduct) {
  document.title = `${selectedProduct.name} ${selectedProduct.label} — RX Mobilidade`;
  const modelName = `${selectedProduct.name} ${selectedProduct.label}`.trim();
  const infoUrl = `https://wa.me/message/3YJ4QPPL6SRSH1?text=${encodeURIComponent(`Olá! Vi a ${modelName} no site e quero saber mais.`)}`;
  const testUrl = `https://wa.me/message/3YJ4QPPL6SRSH1?text=${encodeURIComponent(`Olá! Quero saber mais sobre a ${modelName}.`)}`;
  const photos = selectedProduct.photos?.length ? selectedProduct.photos : [selectedProduct.image];
  const conditionAndClassification = [selectedProduct.condition, selectedProduct.classification].filter(Boolean);
  detailContainer.innerHTML = `
    <div class="detail-gallery">
      <button class="detail-image" type="button" aria-label="Ampliar foto de ${modelName}"><img src="${photos[0]}" alt="${selectedProduct.imageAlt}"></button>
      ${photos.length > 1 ? `<div class="detail-thumbnails">${photos.map((photo, index) => `<button type="button" data-photo="${photo}" class="${index === 0 ? "is-active" : ""}" aria-label="Ver foto ${index + 1}"><img src="${photo}" alt="Miniatura ${index + 1} de ${modelName}" loading="lazy"></button>`).join("")}</div>` : ""}
    </div>
    <section class="detail-copy" aria-labelledby="detail-title">
      <p class="eyebrow"><span class="eyebrow-mark"></span> Conheça de perto</p>
      <h1 id="detail-title">${selectedProduct.name} <em>${selectedProduct.label}</em></h1>
      ${conditionAndClassification.length ? `<p class="detail-tags">${conditionAndClassification.join(" · ")}</p>` : ""}
      <p class="detail-description">${selectedProduct.description}</p>
      <p class="detail-price">${selectedProduct.price || "Consulte condições"}</p>
      <div class="detail-colors" aria-label="Cores disponíveis">${(selectedProduct.colors || ["Consulte cores"]).map((color) => `<span title="${color}"><i aria-hidden="true"></i>${color}</span>`).join("")}</div>
      <a class="button button-gold detail-whatsapp" href="${infoUrl}" target="_blank" rel="noopener noreferrer">Quero essa no WhatsApp <span class="arrow" aria-hidden="true">↗</span></a>
      ${selectedProduct.highlights?.length ? `
        <h2 class="detail-section-title">Destaques</h2>
        <ul class="detail-highlights">${selectedProduct.highlights.map((highlight) => `<li>${highlight}</li>`).join("")}</ul>
      ` : ""}
        <h2 class="detail-section-title">Especificações</h2>
        <dl class="detail-specifications"><div><dt>Motor</dt><dd>${selectedProduct.power ? `${selectedProduct.power}W` : "Consulte"}</dd></div><div><dt>Bateria</dt><dd>${selectedProduct.battery || "Consulte"}</dd></div><div><dt>Autonomia</dt><dd>${selectedProduct.autonomy || "Até 60 km"}</dd></div><div><dt>Velocidade máxima</dt><dd>${selectedProduct.maxSpeed || "Consulte"}</dd></div><div><dt>Tempo de recarga</dt><dd>${selectedProduct.rechargeTime || "6 horas"}</dd></div><div><dt>Carga máxima</dt><dd>${selectedProduct.maxLoad || "Consulte"}</dd></div><div><dt>Peso</dt><dd>${selectedProduct.weight || "Consulte"}</dd></div><div><dt>Aro/pneu</dt><dd>${selectedProduct.tire || "Consulte"}</dd></div></dl>
      <div class="detail-reasons"><h2>Por que escolher</h2><ul><li><b>01</b><span>Bateria de lítio 60V 25Ah</span></li><li><b>02</b><span>Garantia e espaço para bateria extra</span></li><li><b>03</b><span>Pagamento em até 18x no cartão</span></li></ul></div>
      <p class="payment-callout">${selectedProduct.callout}</p>
      <a class="button button-outline" href="${testUrl}" target="_blank" rel="noopener noreferrer">Falar sobre pagamento <span class="arrow" aria-hidden="true">↗</span></a>
    </section>
  `;
  const mainImage = detailContainer.querySelector(".detail-image img");
  detailContainer.querySelectorAll(".detail-thumbnails button").forEach((thumb) => thumb.addEventListener("click", () => {
    mainImage.src = thumb.dataset.photo;
    detailContainer.querySelectorAll(".detail-thumbnails button").forEach((item) => item.classList.remove("is-active"));
    thumb.classList.add("is-active");
  }));
  detailContainer.querySelector(".detail-image").addEventListener("click", () => {
    if (mainImage.requestFullscreen) mainImage.requestFullscreen();
  });
  const others = window.RX_PRODUCTS.filter((product) => product.slug !== selectedProduct.slug);
  if (others.length) {
    const otherSection = document.createElement("section");
    otherSection.className = "other-models";
    otherSection.innerHTML = `<h2>Outros modelos</h2><div>${others.map((product) => `<article><a href="produto.html?slug=${encodeURIComponent(product.slug)}"><img src="${product.image}" alt="${product.imageAlt}" loading="lazy"><h3>${product.name}</h3><span>Ver modelo ↗</span></a></article>`).join("")}</div>`;
    detailContainer.append(otherSection);
  }
  const mobileBar = document.createElement("a");
  mobileBar.className = "detail-mobile-whatsapp";
  mobileBar.href = infoUrl;
  mobileBar.target = "_blank";
  mobileBar.rel = "noopener noreferrer";
  mobileBar.innerHTML = "Quero essa no WhatsApp <span class=\"arrow\" aria-hidden=\"true\">↗</span>";
  document.body.append(mobileBar);
} else {
  detailContainer.innerHTML = `
    <section class="detail-not-found">
      <p class="eyebrow"><span class="eyebrow-mark"></span> RX Mobilidade</p>
      <h1>Modelo não encontrado.</h1>
      <p>Volte ao catálogo para conhecer o modelo disponível.</p>
      <a class="button button-gold" href="catalog.html">Voltar ao catálogo <span class="arrow" aria-hidden="true">↗</span></a>
    </section>
  `;
}
