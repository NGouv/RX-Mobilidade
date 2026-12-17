import assert from "node:assert/strict";
import test from "node:test";
import productsHandler from "../api/products.js";

function createResponse() {
  return {
    statusCode: 0,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("public products expose frontend fields without private product or image metadata", async () => {
  const productRows = [
    {
      id: "internal-hidden-id",
      slug: "scooter-sem-preco",
      name: "Scooter",
      category: "Scooter",
      model: "RX-1",
      power: "100W",
      condition: "Nova",
      classification: "Elétrica",
      short_description: "Descrição curta",
      description: "Descrição completa",
      is_available: true,
      is_active: true,
      is_featured: true,
      show_price: false,
      sale_price: 8990,
      price_text: "Consulte",
      payments: ["Pix"],
      installments_max: 18,
      commercial_notes: "Anotação privada",
      internal_margin: 25,
      whatsapp_url: "https://wa.me/5511999999999",
      colors: ["Preta"],
      specifications: [{ name: "Autonomia", value: "Até 60 km", internal: "não publicar" }],
      highlights: ["Bateria removível"],
      differentiators_title: "Diferenciais",
      differentiators: ["Garantia"],
      catalog_payment_text: "Consulte condições",
      image_alt: "Scooter RX",
      sort_order: 0,
      created_at: "internal timestamp",
      product_images: [{
        id: "internal-image-id",
        source_url: "assets/moto.jfif",
        storage_path: null,
        alt: "Scooter lateral",
        sort_order: 0,
        is_primary: true,
        created_at: "internal image timestamp"
      }]
    },
    {
      id: "internal-visible-id",
      slug: "scooter-com-preco",
      name: "Scooter com preço",
      category: "Scooter",
      model: "RX-2",
      power: "1000W",
      is_available: false,
      is_active: true,
      show_price: true,
      sale_price: 8990,
      price_text: "Consulte",
      payments: [],
      specifications: [],
      colors: [],
      highlights: [],
      differentiators: [],
      product_images: []
    }
  ];
  const originalFetch = globalThis.fetch;
  const originalEnv = {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY
  };
  const requestedUrls = [];

  process.env.SUPABASE_URL = "https://project.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  globalThis.fetch = async (input) => {
    const url = new URL(input);
    requestedUrls.push(url);
    const data = url.pathname.endsWith("/products")
      ? productRows
      : [
          { key: "whatsapp_url", value: "https://wa.me/5511999999999" },
          { key: "catalog_payment_text", value: "Consulte condições" },
          { key: "store_name", value: "Configuração não usada no frontend" }
        ];
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify(data)
    };
  };

  try {
    const response = createResponse();
    await productsHandler({
      method: "GET",
      url: "/api/products",
      headers: { host: "localhost" }
    }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.products.length, 2);
    const hiddenPriceProduct = response.body.products[0];
    const visiblePriceProduct = response.body.products[1];

    assert.equal(hiddenPriceProduct.price, "Consulte");
    assert.equal(Object.hasOwn(hiddenPriceProduct, "sale_price"), false);
    assert.equal(Object.hasOwn(hiddenPriceProduct, "commercial_notes"), false);
    assert.equal(Object.hasOwn(hiddenPriceProduct, "internal_margin"), false);
    assert.equal(Object.hasOwn(hiddenPriceProduct, "id"), false);
    assert.equal(Object.hasOwn(hiddenPriceProduct, "show_price"), false);
    assert.equal(Object.hasOwn(hiddenPriceProduct, "product_images"), false);
    assert.equal(Object.hasOwn(hiddenPriceProduct, "created_at"), false);
    assert.deepEqual(hiddenPriceProduct.specifications, [{ name: "Autonomia", value: "Até 60 km" }]);
    assert.deepEqual(hiddenPriceProduct.gallery, [{
      url: "assets/moto.jfif",
      alt: "Scooter lateral",
      color: ""
    }]);
    assert.deepEqual(hiddenPriceProduct.photos, ["assets/moto.jfif"]);
    assert.equal(hiddenPriceProduct.image, "assets/moto.jfif");
    assert.equal(hiddenPriceProduct.label, "100W");
    assert.equal(hiddenPriceProduct.autonomy, "Até 60 km");
    assert.equal(hiddenPriceProduct.callout, "Consulte condições");

    assert.equal(
      visiblePriceProduct.price,
      new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(8990)
    );
    assert.equal(Object.hasOwn(visiblePriceProduct, "sale_price"), false);
    assert.deepEqual(Object.keys(response.body.settings).sort(), ["catalog_payment_text", "whatsapp_url"]);

    const productQuery = requestedUrls.find((url) => url.pathname.endsWith("/products"));
    assert.doesNotMatch(productQuery.searchParams.get("select"), /\*/);
    assert.doesNotMatch(productQuery.searchParams.get("select"), /commercial_notes|internal_margin/);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("public products reject invalid featured filters", async () => {
  const response = createResponse();
  await productsHandler({
    method: "GET",
    url: "/api/products?featured=unexpected",
    headers: { host: "localhost" }
  }, response);

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, { error: "Filtro de destaque inválido." });
});
