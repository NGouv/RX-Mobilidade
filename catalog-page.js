const grid = document.querySelector("#catalog-grid");
const categoryFilter = document.querySelector("#category-filter");
const sortFilter = document.querySelector("#sort-filter");

function renderCatalog() {
  let products = [...window.RX_PRODUCTS];
  const category = categoryFilter.value;
  if (category !== "all") products = products.filter((product) => product.category === category);

  if (sortFilter.value === "power-asc") products.sort((a, b) => (a.power || 0) - (b.power || 0));
  if (sortFilter.value === "power-desc") products.sort((a, b) => (b.power || 0) - (a.power || 0));

  grid.innerHTML = products.length ? products.map((product) => `
    <article class="catalog-card" data-reveal>
      <a class="catalog-card-image" href="produto.html?slug=${encodeURIComponent(product.slug)}" aria-label="Ver ${product.name}">
        <img src="${product.image}" alt="${product.imageAlt}" loading="lazy">
      </a>
      <div class="catalog-card-info">
        <p class="eyebrow">${product.category || "Modelo"}</p>
        <h2>${product.name}</h2>
        <dl><div><dt>Motor</dt><dd>${product.power ? `${product.power}W` : "Consulte"}</dd></div><div><dt>Autonomia</dt><dd>${product.autonomy || "Até 60 km"}</dd></div><div><dt>Bateria</dt><dd>${product.battery || "60V 25Ah"}</dd></div></dl>
        <p class="catalog-card-price">${product.price || "Consulte"}</p>
        <a class="button button-gold" href="produto.html?slug=${encodeURIComponent(product.slug)}">Ver detalhes <span class="arrow" aria-hidden="true">↗</span></a>
      </div>
    </article>
  `).join("") : '<p class="product-empty">Nenhum modelo encontrado neste filtro.</p>';
  grid.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible"));
}

categoryFilter.addEventListener("change", renderCatalog);
sortFilter.addEventListener("change", renderCatalog);
renderCatalog();
