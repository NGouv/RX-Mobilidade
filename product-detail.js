const detailContainer = document.querySelector("#product-detail-content");
const productSlug = new URLSearchParams(window.location.search).get("slug");
const specificationPlaceholders = new Set([
  "",
  "consulte",
  "a consultar",
  "test",
  "teste",
  "placeholder",
  "provisorio",
  "nao informado",
  "nao cadastrado",
  "nao disponivel",
  "n/a",
  "-"
]);

function escapeDetailText(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function normalizeDetailText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function displayText(value) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

function isUsefulSpecification(value) {
  const text = normalizeDetailText(value);
  const words = text.split(" ");
  return Boolean(text)
    && !specificationPlaceholders.has(text)
    && !text.startsWith("consulte ")
    && !words.some((word) => ["test", "teste", "placeholder", "provisorio"].includes(word));
}

function readSpecification(product, aliases, fields = []) {
  const normalizedAliases = aliases.map(normalizeDetailText);
  const match = (Array.isArray(product.specifications) ? product.specifications : [])
    .find((item) => item && normalizedAliases.includes(normalizeDetailText(item.name)));
  if (match && isUsefulSpecification(match.value)) return displayText(match.value);

  for (const field of fields) {
    const value = product[field];
    if (isUsefulSpecification(value)) return displayText(value);
  }
  return "";
}

const specificationDefinitions = [
  {
    name: "Motor",
    aliases: ["Motor", "Potência do motor", "Potência"],
    fields: ["label"],
    icon: '<path d="M7 7h8l2 3h3v6h-3l-2 3H7l-2-3H3v-6h2l2-3Z"/><path d="M11 10 9 13h3l-1 3 4-5h-3l1-1"/>'
  },
  {
    name: "Autonomia",
    aliases: ["Autonomia"],
    fields: ["autonomy"],
    icon: '<path d="M12 3v3"/><path d="M12 12 16 9"/><circle cx="12" cy="13" r="8"/>'
  },
  {
    name: "Velocidade máxima",
    aliases: ["Velocidade máxima", "Velocidade"],
    fields: ["maxSpeed"],
    icon: '<path d="M4 17a9 9 0 1 1 16 0"/><path d="m12 13 4-4"/><path d="M7 17h10"/>'
  },
  {
    name: "Bateria",
    aliases: ["Tipo de bateria", "Bateria"],
    fields: ["battery"],
    icon: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 2h6v3H9z"/><path d="m13 8-3 5h3l-2 4"/>'
  },
  {
    name: "Tempo de recarga",
    aliases: ["Tempo de recarga", "Recarga"],
    fields: ["rechargeTime"],
    icon: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M9 2h6"/>'
  },
  {
    name: "Capacidade de carga",
    aliases: ["Carga máxima", "Capacidade de carga", "Capacidade"],
    fields: ["maxLoad"],
    icon: '<path d="M4 8h16l-1 12H5L4 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/>'
  }
];

function getWhatsAppUrl(product, selectedColor) {
  const fallback = "https://wa.me/message/3YJ4QPPL6SRSH1";
  const candidate = product.whatsapp_url || window.RX_SETTINGS?.whatsapp_url || fallback;
  const modelName = [product.name, product.label].map(displayText).filter(Boolean).join(" ");
  const category = displayText(product.category).toLocaleLowerCase("pt-BR");
  const vehicle = [category, modelName].filter(Boolean).join(" ");
  const color = selectedColor ? ` na cor ${selectedColor}` : "";
  const message = `Olá! Tenho interesse na ${vehicle}${color}. Gostaria de mais informações.`;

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

function getProductPhotos(product) {
  const gallery = Array.isArray(product.gallery) ? product.gallery : [];
  const photos = gallery.filter(Boolean).map((photo) => ({
    url: displayText(photo.url || photo.public_url || photo.source_url),
    alt: displayText(photo.alt || photo.image_alt),
    color: displayText(photo.color || photo.color_name || photo.colorName)
  })).filter((photo) => photo.url);

  if (photos.length) return photos;

  const legacyPhotos = (Array.isArray(product.photos) ? product.photos : []).filter(Boolean)
    .map((photo) => typeof photo === "string"
      ? { url: photo, alt: displayText(product.imageAlt) }
      : { url: displayText(photo.url), alt: displayText(photo.alt) })
    .filter((photo) => photo.url);
  if (legacyPhotos.length) return legacyPhotos;

  const image = displayText(product.image);
  return image ? [{ url: image, alt: displayText(product.imageAlt) }] : [];
}

function getPhotosForColor(photos, color) {
  const normalizedColor = normalizeDetailText(color);
  if (!normalizedColor) return photos;

  const matches = photos.filter((photo) => {
    if (photo.color) return normalizeDetailText(photo.color) === normalizedColor;
    return [photo.alt, photo.url].some((value) =>
      normalizeDetailText(value).includes(normalizedColor)
    );
  });
  return matches.length ? matches : photos;
}

function getColorOptions(product) {
  return [...new Set((Array.isArray(product.colors) ? product.colors : [])
    .map((color) => typeof color === "string" ? color.trim() : displayText(color?.name))
    .filter(Boolean))];
}

function renderColorOptions(colors, selectedColor) {
  if (!colors.length) return "";
  const options = colors.filter((color) => isUsefulSpecification(color)
    && !normalizeDetailText(color).startsWith("consulte"));
  if (!options.length) {
    return `
      <section class="detail-colors" aria-labelledby="detail-colors-title">
        <h2 id="detail-colors-title">Cores disponíveis</h2>
        <p class="detail-color-inquiry">Consulte as cores disponíveis com a equipe RX.</p>
      </section>
    `;
  }

  return `
    <section class="detail-colors" aria-labelledby="detail-colors-title">
      <h2 id="detail-colors-title">Cores disponíveis</h2>
      <div class="detail-color-options" role="group" aria-labelledby="detail-colors-title">
        ${options.map((color) => `
          <button type="button" class="detail-color-option${color === selectedColor ? " is-selected" : ""}"
            data-product-color="${escapeDetailText(color)}" aria-pressed="${color === selectedColor}">
            ${escapeDetailText(color)}
          </button>
        `).join("")}
      </div>
      <p class="detail-selected-color">Cor selecionada: <strong data-selected-color>${escapeDetailText(selectedColor)}</strong></p>
    </section>
  `;
}

function renderGallery(photos, modelName) {
  const firstPhoto = photos[0] || { url: "", alt: modelName };
  const multiplePhotos = photos.length > 1;
  const photoAlt = isUsefulSpecification(firstPhoto.alt) ? firstPhoto.alt : modelName;
  const thumbnails = multiplePhotos
    ? `<div class="detail-thumbnails" aria-label="Miniaturas da galeria">${photos.map((photo, index) => `
        <button type="button" data-photo-index="${index}" class="${index === 0 ? "is-active" : ""}"
          aria-label="Ver foto ${index + 1} de ${photos.length}" aria-pressed="${index === 0}">
          <img src="${escapeDetailText(photo.url)}" alt="" loading="lazy" decoding="async">
        </button>
      `).join("")}</div>`
    : "";
  const controls = multiplePhotos
    ? `
      <button type="button" class="detail-gallery-arrow is-previous" data-gallery-control="previous" aria-label="Foto anterior">‹</button>
      <button type="button" class="detail-gallery-arrow is-next" data-gallery-control="next" aria-label="Próxima foto">›</button>
      <span class="detail-gallery-count" aria-live="polite">01 / ${String(photos.length).padStart(2, "0")}</span>
    `
    : "";

  return `
    <div class="detail-gallery-stage">
      <button type="button" class="detail-image-zoom" aria-label="Ampliar foto de ${escapeDetailText(modelName)}">
        <img src="${escapeDetailText(firstPhoto.url)}" alt="${escapeDetailText(photoAlt)}" loading="eager" decoding="async" fetchpriority="high">
      </button>
      ${controls}
    </div>
    ${thumbnails}
    <dialog class="detail-lightbox" aria-label="Imagem ampliada de ${escapeDetailText(modelName)}">
      <button type="button" class="detail-lightbox-close" aria-label="Fechar imagem ampliada">×</button>
      <img src="${escapeDetailText(firstPhoto.url)}" alt="${escapeDetailText(photoAlt)}" decoding="async">
    </dialog>
  `;
}

function updateMeta(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.setAttribute("content", value);
}

function setProductMetadata(product, modelName, photos) {
  const description = [product.short_description, product.description]
    .map(displayText).find(isUsefulSpecification) || modelName;
  document.title = `${modelName} — RX Mobilidade`;
  updateMeta('meta[name="description"]', description.slice(0, 160));
  updateMeta('meta[property="og:title"]', `${modelName} — RX Mobilidade`);
  updateMeta('meta[property="og:description"]', description.slice(0, 160));
  const canonicalUrl = new URL("/produto.html", window.location.origin);
  canonicalUrl.searchParams.set("slug", product.slug);
  let canonicalLink = document.querySelector('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement("link");
    canonicalLink.rel = "canonical";
    document.head.append(canonicalLink);
  }
  canonicalLink.href = canonicalUrl.toString();
  updateMeta('meta[property="og:url"]', canonicalUrl.toString());
  if (photos[0]?.url) {
    updateMeta('meta[property="og:image"]', new URL(photos[0].url, window.location.href).toString());
  }
  document.querySelector("#product-structured-data")?.remove();
  const structuredData = document.createElement("script");
  structuredData.id = "product-structured-data";
  structuredData.type = "application/ld+json";
  const productData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: modelName,
    description: description.slice(0, 5000),
    category: product.category,
    brand: { "@type": "Brand", name: "RX Mobilidade" }
  };
  if (photos.length) {
    productData.image = photos.map((photo) => new URL(photo.url, window.location.href).toString());
  }
  structuredData.textContent = JSON.stringify(productData);
  document.head.append(structuredData);
}

function renderSpecificationGrid(product) {
  const available = specificationDefinitions.map((definition) => ({
    ...definition,
    value: readSpecification(product, definition.aliases, definition.fields)
  })).filter((definition) => definition.value);

  if (!available.length) return "";
  return `
    <section class="detail-spec-section" aria-labelledby="detail-specifications-title">
      <h2 class="detail-section-title" id="detail-specifications-title">Especificações técnicas</h2>
      <dl class="detail-specifications">
        ${available.map((specification) => `
          <div>
            <dt>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${specification.icon}</svg>
              <span>${escapeDetailText(specification.name)}</span>
            </dt>
            <dd>${escapeDetailText(specification.value)}</dd>
          </div>
        `).join("")}
      </dl>
    </section>
  `;
}

function renderPaymentSection(product) {
  const payments = [...new Set((Array.isArray(product.payments) ? product.payments : [])
    .map(displayText)
    .filter((payment) => isUsefulSpecification(payment)))];
  const paymentSummaryCandidate = payments.length ? "" : displayText(product.callout);
  const paymentSummary = isUsefulSpecification(paymentSummaryCandidate) ? paymentSummaryCandidate : "";
  if (!payments.length && !paymentSummary) return "";

  return `
    <section class="detail-payment" aria-labelledby="detail-payment-title">
      <h2 class="detail-section-title" id="detail-payment-title">Condições de pagamento</h2>
      ${payments.length
        ? `<ul class="detail-payment-options">${payments.map((payment) => `<li>${escapeDetailText(payment)}</li>`).join("")}</ul>`
        : paymentSummary ? `<p class="detail-payment-summary">${escapeDetailText(paymentSummary)}</p>` : ""}
    </section>
  `;
}

function renderProduct(product) {
  const productName = displayText(product.name) || "Scooter elétrica";
  const powerCandidate = displayText(product.label) || (Number(product.power) > 0 ? `${product.power}W` : "");
  const power = isUsefulSpecification(powerCandidate) ? powerCandidate : "";
  const modelName = [productName, power].filter(Boolean).join(" ");
  const categoryCandidate = displayText(product.category);
  const category = isUsefulSpecification(categoryCandidate) ? categoryCandidate : "";
  const model = displayText(product.model);
  const description = [product.short_description, product.description]
    .map(displayText).find(isUsefulSpecification) || "";
  const priceCandidate = displayText(product.price || product.price_text);
  const price = priceCandidate && !["test", "teste", "placeholder", "provisorio"]
    .some((placeholder) => normalizeDetailText(priceCandidate).startsWith(placeholder)) ? priceCandidate : "";
  const colors = getColorOptions(product);
  const selectableColors = colors.filter((color) => !normalizeDetailText(color).startsWith("consulte"));
  let selectedColor = selectableColors[0] || "";
  const basePhotos = getProductPhotos(product);
  const tags = [
    model && !normalizeDetailText(productName).includes(normalizeDetailText(model)) ? `Modelo ${model}` : "",
    displayText(product.condition),
    displayText(product.classification),
    product.is_available === false ? "Indisponível" : ""
  ].filter(isUsefulSpecification);
  const highlights = (Array.isArray(product.highlights) ? product.highlights : [])
    .map(displayText).filter(isUsefulSpecification);
  const differentiators = (Array.isArray(product.differentials) ? product.differentials : [])
    .map(displayText).filter(isUsefulSpecification);
  const specificationMarkup = renderSpecificationGrid(product);
  const highlightsMarkup = highlights.length ? `
    <section class="detail-highlights-block" aria-labelledby="detail-highlights-title">
      <h2 class="detail-section-title" id="detail-highlights-title">Destaques</h2>
      <ul class="detail-highlights">${highlights.map((highlight) => `<li>${escapeDetailText(highlight)}</li>`).join("")}</ul>
    </section>
  ` : "";
  const differentiatorsMarkup = differentiators.length ? `
    <section class="detail-reasons">
      <h2>${escapeDetailText(displayText(product.differentialsTitle) || "Diferenciais")}</h2>
      <ul>${differentiators.map((item, index) => `<li><b>${String(index + 1).padStart(2, "0")}</b><span>${escapeDetailText(item)}</span></li>`).join("")}</ul>
    </section>
  ` : "";
  const paymentMarkup = renderPaymentSection(product);
  const supportingMarkup = [highlightsMarkup, differentiatorsMarkup, paymentMarkup].filter(Boolean).join("");
  const detailSectionsMarkup = specificationMarkup || supportingMarkup
    ? `
      <div class="detail-product-sections${specificationMarkup && supportingMarkup ? " has-two-columns" : ""}">
        ${specificationMarkup}
        ${supportingMarkup ? `<div class="detail-info-stack">${supportingMarkup}</div>` : ""}
      </div>
    `
    : "";

  setProductMetadata(product, modelName, basePhotos);
  detailContainer.innerHTML = `
    <div class="detail-product-grid">
      <div class="detail-gallery" aria-label="Galeria de ${escapeDetailText(modelName)}"></div>
      <section class="detail-copy" aria-labelledby="detail-title">
        <p class="detail-category">${escapeDetailText(category || "RX Mobilidade")}</p>
        <h1 id="detail-title">${escapeDetailText(productName)}${power ? `<span>${escapeDetailText(power)}</span>` : ""}</h1>
        ${tags.length ? `<p class="detail-tags">${tags.map(escapeDetailText).join(" · ")}</p>` : ""}
        ${description ? `<p class="detail-description">${escapeDetailText(description)}</p>` : ""}
        ${price ? `<p class="detail-price">${escapeDetailText(price)}</p>` : ""}
        ${renderColorOptions(colors, selectedColor)}
        <a class="button button-gold detail-whatsapp" href="#" target="_blank" rel="noopener noreferrer">
          Quero essa no WhatsApp <span class="arrow" aria-hidden="true">↗</span>
        </a>
      </section>
    </div>
    ${detailSectionsMarkup}
    <section class="detail-trust" aria-label="Informações da loja RX">
      <div><span class="detail-trust-icon" aria-hidden="true">✓</span><span>Garantia nos modelos</span></div>
      <div><span class="detail-trust-icon" aria-hidden="true">↗</span><span>Atendimento pelo WhatsApp</span></div>
      <div><span class="detail-trust-icon" aria-hidden="true">⌖</span><span>Loja física em Praia Grande</span></div>
    </section>
  `;

  const gallery = detailContainer.querySelector(".detail-gallery");
  let activePhotos = getPhotosForColor(basePhotos, selectedColor);

  function bindGallery() {
    gallery.innerHTML = renderGallery(activePhotos, modelName);
    const mainImage = gallery.querySelector(".detail-image-zoom img");
    const lightbox = gallery.querySelector(".detail-lightbox");
    const lightboxImage = lightbox.querySelector("img");
    let activeIndex = 0;

    function selectPhoto(index) {
      activeIndex = (index + activePhotos.length) % activePhotos.length;
      const photo = activePhotos[activeIndex];
      mainImage.src = photo.url;
      mainImage.alt = isUsefulSpecification(photo.alt) ? photo.alt : modelName;
      lightboxImage.src = photo.url;
      lightboxImage.alt = isUsefulSpecification(photo.alt) ? photo.alt : modelName;
      gallery.querySelectorAll(".detail-thumbnails button").forEach((button, buttonIndex) => {
        const selected = buttonIndex === activeIndex;
        button.classList.toggle("is-active", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      const counter = gallery.querySelector(".detail-gallery-count");
      if (counter) counter.textContent = `${String(activeIndex + 1).padStart(2, "0")} / ${String(activePhotos.length).padStart(2, "0")}`;
    }

    gallery.querySelectorAll("[data-photo-index]").forEach((button) => {
      button.addEventListener("click", () => selectPhoto(Number(button.dataset.photoIndex)));
    });
    gallery.querySelectorAll("[data-gallery-control]").forEach((button) => {
      button.addEventListener("click", () => selectPhoto(activeIndex + (button.dataset.galleryControl === "next" ? 1 : -1)));
    });
    gallery.querySelector(".detail-image-zoom").addEventListener("click", () => lightbox.showModal());
    gallery.querySelector(".detail-lightbox-close").addEventListener("click", () => lightbox.close());
    lightbox.addEventListener("click", (event) => {
      if (event.target === lightbox) lightbox.close();
    });
  }

  const primaryLink = detailContainer.querySelector(".detail-whatsapp");

  function updateContactLink() {
    primaryLink.href = getWhatsAppUrl(product, selectedColor);
  }

  detailContainer.querySelectorAll("[data-product-color]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedColor = button.dataset.productColor;
      detailContainer.querySelectorAll("[data-product-color]").forEach((option) => {
        const selected = option === button;
        option.classList.toggle("is-selected", selected);
        option.setAttribute("aria-pressed", String(selected));
      });
      const selectedColorLabel = detailContainer.querySelector("[data-selected-color]");
      if (selectedColorLabel) selectedColorLabel.textContent = selectedColor;
      activePhotos = getPhotosForColor(basePhotos, selectedColor);
      if (activePhotos.length) bindGallery();
      updateContactLink();
    });
  });

  if (activePhotos.length) bindGallery();
  else gallery.innerHTML = '<div class="detail-image-placeholder">Imagem não cadastrada.</div>';
  updateContactLink();
}

function renderNotFound() {
  document.title = "Modelo não encontrado — RX Mobilidade";
  detailContainer.innerHTML = `
    <section class="detail-not-found">
      <p class="detail-category">RX Mobilidade</p>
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
        <p class="detail-category">RX Mobilidade</p>
        <h1>Não foi possível carregar este modelo.</h1>
        <p>Tente novamente mais tarde ou fale com a nossa equipe.</p>
        <a class="button button-gold" href="catalog.html">Voltar ao catálogo <span class="arrow" aria-hidden="true">↗</span></a>
      </section>
    `;
  });
