function escapeProductText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

window.escapeRxText = escapeProductText;

window.renderProductCard = function (product, index) {
  const productName = `${product.name} ${product.label || ""}`.trim();
  const href = `produto.html?slug=${encodeURIComponent(product.slug)}`;
  const paymentText = product.callout || window.RX_SETTINGS.catalog_payment_text || "Até 18x no cartão, Pix ou dinheiro.";

  return `
    <article class="product" data-reveal>
      <a class="product-card-link" href="${href}" aria-label="Ver detalhes de ${escapeProductText(productName)}">
        <div class="product-image-wrap">
          <span class="product-image-kicker">${String(index + 1).padStart(2, "0")} <span>/ ${escapeProductText(product.category || "MODELO EM DESTAQUE")}</span></span>
          <img src="${escapeProductText(product.image || "")}" alt="${escapeProductText(product.imageAlt || productName)}" loading="lazy">
        </div>
        <div class="product-info">
          <p class="eyebrow product-label"><span class="eyebrow-mark"></span> ${escapeProductText(product.category || "Disponível no catálogo")}</p>
          <h3>${escapeProductText(product.name)} <span>${escapeProductText(product.label || "")}</span></h3>
          ${product.is_available === false ? '<p class="product-availability">Indisponível no momento</p>' : ""}
          <dl class="product-specs">
            <div><dt>Motor</dt><dd>${escapeProductText(product.label || "Consulte")}</dd></div>
            <div><dt>Autonomia</dt><dd>${escapeProductText(product.autonomy || "Consulte")}</dd></div>
            <div><dt>Bateria</dt><dd>${escapeProductText(product.battery || "Consulte")}</dd></div>
          </dl>
          <p class="payment-callout">${escapeProductText(paymentText)}</p>
          <span class="button button-gold product-cta">Ver detalhes <span class="arrow" aria-hidden="true">↗</span></span>
        </div>
      </a>
    </article>
  `;
};
