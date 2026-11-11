const productList = document.querySelector("#product-list");

if (productList) {
  if (window.RX_PRODUCTS.length === 0) {
    productList.innerHTML = '<p class="product-empty">Catálogo em atualização. Conheça os modelos disponíveis diretamente com nossa equipe.</p>';
  } else {
    productList.classList.toggle("has-multiple", window.RX_PRODUCTS.length > 1);
    productList.innerHTML = window.RX_PRODUCTS.map((product, index) => `
      <a class="product" href="produto.html?slug=${encodeURIComponent(product.slug)}" data-reveal aria-label="Ver detalhes de ${product.name} ${product.label}">
        <div class="product-image-wrap">
          <span class="product-image-kicker">${String(index + 1).padStart(2, "0")} <span>/ MODELO EM DESTAQUE</span></span>
          <img src="${product.image}" width="${product.slug === "x13-eletrica-1000w" ? "1440" : "480"}" height="${product.slug === "x13-eletrica-1000w" ? "1918" : "640"}" alt="${product.imageAlt}" loading="lazy">
          <span class="product-image-caption">RX MOBILIDADE · SCOOTERS ELÉTRICAS</span>
        </div>
        <div class="product-info">
          <p class="eyebrow product-label"><span class="eyebrow-mark"></span> Disponível no catálogo</p>
          <h3>${product.name} <span>${product.label}</span></h3>
          ${product.condition || product.classification ? `<p class="product-tags">${[product.condition, product.classification].filter(Boolean).join(" · ")}</p>` : ""}
          <p class="product-description">${product.description}</p>
          <div class="product-rule"></div>
          <p class="test-drive">${product.callout}</p>
          <span class="button button-gold product-cta">Ver detalhes <span class="arrow" aria-hidden="true">↗</span></span>
        </div>
      </a>
    `).join("");
    productList.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible"));
  }
}
