import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

test("homepage renders at most six featured products and keeps the full catalog link", async () => {
  const [catalogScript, homeHtml] = await Promise.all([
    readFile(new URL("../catalog.js", import.meta.url), "utf8"),
    readFile(new URL("../index.html", import.meta.url), "utf8")
  ]);
  const products = Array.from({ length: 8 }, (_unused, index) => ({ id: index + 1 }));
  const toggles = [];
  const productList = {
    innerHTML: "",
    classList: { toggle: (...args) => toggles.push(args) },
    querySelectorAll: () => []
  };
  let loadOptions;
  const window = {
    loadRxProducts: async (options) => {
      loadOptions = options;
      return products;
    },
    renderProductCard: (product, index) => `<article>${product.id}:${index}</article>`
  };

  runInNewContext(catalogScript, {
    window,
    document: { querySelector: (selector) => selector === "#product-list" ? productList : null },
    console
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(loadOptions.featuredOnly, true);
  assert.equal((productList.innerHTML.match(/<article>/g) || []).length, 6);
  assert.deepEqual(toggles, [["has-multiple", true]]);
  assert.match(homeHtml, /href="https:\/\/rx-mobilidade\.vercel\.app\/catalog\.html">Ver catálogo completo/);
});

test("full catalog continues rendering every returned product", async () => {
  const catalogScript = await readFile(new URL("../catalog-page.js", import.meta.url), "utf8");
  const products = Array.from({ length: 8 }, (_unused, index) => ({ id: index + 1, category: "Scooter" }));
  const grid = { innerHTML: "", querySelectorAll: () => [] };
  const categoryFilter = { value: "all", innerHTML: "", addEventListener() {} };
  const sortFilter = { value: "featured", addEventListener() {} };
  const window = {
    RX_PRODUCTS: products,
    loadRxProducts: async () => {},
    renderProductCard: (product, index) => `<article>${product.id}:${index}</article>`,
    escapeRxText: (value) => String(value)
  };
  const elements = {
    "#catalog-grid": grid,
    "#category-filter": categoryFilter,
    "#sort-filter": sortFilter
  };

  runInNewContext(catalogScript, {
    window,
    document: { querySelector: (selector) => elements[selector] },
    console
  });
  await new Promise((resolve) => setImmediate(resolve));

  assert.equal((grid.innerHTML.match(/<article>/g) || []).length, products.length);
});
