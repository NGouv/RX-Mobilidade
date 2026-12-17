const productList = document.querySelector("#product-list");

if (productList) {
  productList.innerHTML = '<p class="product-empty">Carregando modelos disponíveis...</p>';
  window.loadRxProducts({ featuredOnly: true })
    .then((products) => {
      if (products.length === 0) {
        productList.innerHTML = '<p class="product-empty">Catálogo em atualização. Conheça os modelos disponíveis diretamente com nossa equipe.</p>';
        return;
      }
      const featuredProducts = products.slice(0, 6);
      productList.classList.toggle("has-multiple", featuredProducts.length > 1);
      productList.innerHTML = featuredProducts.map((product, index) => window.renderProductCard(product, index)).join("");
      productList.querySelectorAll("[data-reveal]").forEach((item) => item.classList.add("is-visible"));
    })
    .catch((error) => {
      console.error("Could not load featured RX products.", error);
      productList.innerHTML = '<p class="product-empty">Não foi possível carregar os modelos. Tente novamente mais tarde ou fale com a nossa equipe.</p>';
    });
}
