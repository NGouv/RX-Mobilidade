import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateProduct, validateReview } from "../lib/server/admin-validation.mjs";

const seedText = await readFile(new URL("../supabase/legacy-seed.json", import.meta.url), "utf8");
const legacySeed = JSON.parse(seedText.replace(/^\uFEFF/, ""));

const validProduct = {
  slug: "x13-eletrica-1000w",
  name: "X13 Elétrica",
  category: "Scooter",
  model: "X13",
  power: "1000W",
  price_text: "Consulte",
  installments_max: 18,
  is_active: true,
  is_available: true,
  specifications: [],
  highlights: [],
  differentiators: [],
  payments: ["Cartão em até 18x", "Pix", "Dinheiro"],
  images: [{
    source_url: "assets/moto2.jpg",
    storage_path: null,
    is_primary: true
  }]
};

test("accepts products with optional technical fields and a local legacy image", () => {
  const { product, images } = validateProduct(validProduct);
  assert.equal(product.slug, "x13-eletrica-1000w");
  assert.deepEqual(product.specifications, []);
  assert.equal(product.price_text, "Consulte");
  assert.equal(images[0].source_url, "assets/moto2.jpg");
  assert.equal(images[0].is_primary, true);
});

test("requires exactly one primary image", () => {
  assert.throws(
    () => validateProduct({ ...validProduct, images: [{ ...validProduct.images[0], is_primary: false }] }),
    (error) => error.status === 400
  );
  assert.throws(
    () => validateProduct({
      ...validProduct,
      images: [validProduct.images[0], { ...validProduct.images[0], source_url: "assets/moto.jfif" }]
    }),
    (error) => error.status === 400
  );
});

test("rejects unsafe image paths and non-WhatsApp custom URLs", () => {
  assert.throws(
    () => validateProduct({ ...validProduct, images: [{ storage_path: "../private/file.jpg", is_primary: true }] }),
    (error) => error.status === 400
  );
  assert.throws(
    () => validateProduct({ ...validProduct, whatsapp_url: "javascript:alert(1)" }),
    (error) => error.status === 400
  );
});

test("requires a numeric sale price before making the price visible", () => {
  assert.throws(
    () => validateProduct({ ...validProduct, show_price: true, sale_price: "" }),
    (error) => error.status === 400
  );
  const { product } = validateProduct({ ...validProduct, show_price: true, sale_price: "8990.00" });
  assert.equal(product.sale_price, 8990);
});

test("validates review notes and keeps the supplied date text", () => {
  const review = validateReview({
    customer_name: "Cliente RX",
    comment: "Atendimento excelente.",
    rating: 5,
    review_date: "Uma semana atrás",
    is_active: true
  });
  assert.equal(review.review_date, "Uma semana atrás");
  assert.equal(review.rating, 5);
  assert.throws(
    () => validateReview({ customer_name: "Cliente", comment: "Nota inválida", rating: 6 }),
    (error) => error.status === 400
  );
});

test("legacy import snapshot preserves every current product and customer review", () => {
  assert.equal(legacySeed.products.length, 2);
  assert.deepEqual(legacySeed.products.map((product) => product.slug), ["x13-1000w", "x13-eletrica-1000w"]);
  assert.equal(legacySeed.reviews.length, 32);
  assert.ok(legacySeed.reviews.every((review) => review.rating === 5 && review.name && review.text));
});
