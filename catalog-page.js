const grid = document.querySelector("#catalog-grid");
const categoryFilter = document.querySelector("#category-filter");
const sortFilter = document.querySelector("#sort-filter");

function renderCatalog() {
  let products = [...window.RX_PRODUCTS];
  const category = categoryFilter.value;
  if (category !== "all") products = products.filter((product) => product.category === category);

  if (sortFilter.value === "power-asc") products.sort((a, b) => (a.power || 0) - (b.power || 0));
  if (sortFilter.value === "power-desc") products.sort((a, b) => (b.power || 0) - (a.power || 0));

  grid.innerHTML = products.length
    ? products.map((product, index) => window.renderProductCard(product, index)).join("")
    : '<p class="product-empty">Nenhum modelo encontrado neste filtro.</p>';
  grid.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible"));
}

grid.innerHTML = '<p class="product-empty">Carregando modelos disponíveis...</p>';
window.loadRxProducts()
  .then(() => {
    const categories = [...new Set(window.RX_PRODUCTS.map((product) => product.category).filter(Boolean))].sort();
    categoryFilter.innerHTML = '<option value="all">Todas</option>' + categories.map((category) =>
      `<option value="${window.escapeRxText(category)}">${window.escapeRxText(category)}</option>`
    ).join("");
    categoryFilter.addEventListener("change", renderCatalog);
    sortFilter.addEventListener("change", renderCatalog);
    renderCatalog();
  })
  .catch((error) => {
    console.error("Could not load RX catalog.", error);
    grid.innerHTML = '<p class="product-empty">Não foi possível carregar o catálogo. Tente novamente mais tarde ou fale com a nossa equipe.</p>';
  });
