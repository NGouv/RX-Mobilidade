const productList = document.querySelector("#product-list");

if (productList) {
  if (window.RX_PRODUCTS.length === 0) {
    productList.innerHTML = '<p class="product-empty">Catálogo em atualização. Conheça os modelos disponíveis diretamente com nossa equipe.</p>';
  } else {
    productList.classList.toggle("has-multiple", window.RX_PRODUCTS.length > 1);
    productList.innerHTML = window.RX_PRODUCTS.map((product, index) => `
      <article class="product" data-reveal>
        <div class="product-image-wrap">
          <span class="product-image-kicker">${String(index + 1).padStart(2, "0")} <span>/ ${product.category || "MODELO EM DESTAQUE"}</span></span>
          <img src="${product.image}" width="${product.slug === "x13-eletrica-1000w" ? "1440" : "480"}" height="${product.slug === "x13-eletrica-1000w" ? "1918" : "640"}" alt="${product.imageAlt}" loading="lazy">
        </div>
        <div class="product-info">
          <p class="eyebrow product-label"><span class="eyebrow-mark"></span> ${product.category || "Disponível no catálogo"}</p>
          <h3>${product.name} <span>${product.label}</span></h3>
          <dl class="product-specs"><div><dt>Motor</dt><dd>${product.power ? `${product.power}W` : "Consulte"}</dd></div><div><dt>Autonomia</dt><dd>${product.autonomy || "Até 60 km"}</dd></div><div><dt>Bateria</dt><dd>${product.battery || "60V 25Ah"}</dd></div></dl>
          <p class="payment-callout">${product.callout || "Até 18x no cartão, Pix ou dinheiro."}</p>
          <a class="button button-gold product-cta" href="produto.html?slug=${encodeURIComponent(product.slug)}">Ver detalhes <span class="arrow" aria-hidden="true">↗</span></a>
        </div>
      </article>
    `).join("");
    productList.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible"));
  }
}
