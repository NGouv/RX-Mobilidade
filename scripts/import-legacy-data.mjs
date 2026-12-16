import { readFile } from "node:fs/promises";

const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before importing the legacy data.");
}

const seedText = await readFile(new URL("../supabase/legacy-seed.json", import.meta.url), "utf8");
const seed = JSON.parse(seedText.replace(/^\uFEFF/, ""));

async function request(path, options = {}) {
  const response = await fetch(`${supabaseUrl}${path}`, {
    method: options.method || "GET",
    headers: {
      apikey: serviceRoleKey,
      ...(serviceRoleKey.startsWith("eyJ") ? { Authorization: `Bearer ${serviceRoleKey}` } : {}),
      ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {})
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(`Supabase import failed (${response.status}): ${data?.message || data?.msg || text}`);
  }
  return data;
}

function existingSpecifications(product) {
  const fields = [
    ["Motor", product.label || (product.power ? `${product.power}W` : "Consulte")],
    ["Bateria", product.battery],
    ["Autonomia", product.autonomy],
    ["Velocidade máxima", product.maxSpeed],
    ["Tempo de recarga", product.rechargeTime],
    ["Carga máxima", product.maxLoad],
    ["Peso", product.weight],
    ["Aro/pneu", product.tire]
  ];
  const specifications = fields.map(([name, value]) => ({ name, value: value || "Consulte" }));
  for (const item of product.specifications || []) {
    const existing = specifications.find((specification) =>
      specification.name.toLowerCase() === String(item.name).toLowerCase()
    );
    if (!existing) {
      specifications.push({ name: item.name, value: item.value });
    } else if (String(item.value).includes(existing.value)) {
      existing.value = item.value;
    } else if (!existing.value.includes(String(item.value))) {
      specifications.push({
        name: item.name.toLowerCase() === "bateria" ? "Tipo de bateria" : `${item.name} (informação adicional)`,
        value: item.value
      });
    }
  }
  return specifications;
}

let importedProducts = 0;
for (let index = 0; index < seed.products.length; index += 1) {
  const legacy = seed.products[index];
  const existing = await request(`/rest/v1/products?select=id&slug=eq.${encodeURIComponent(legacy.slug)}`);
  if (existing.length) {
    console.log(`Skipped existing product ${legacy.slug}.`);
    continue;
  }
  const specifications = existingSpecifications(legacy);
  const product = {
    id: null,
    slug: legacy.slug,
    name: legacy.name,
    category: legacy.category || "Scooter",
    model: legacy.name,
    power: legacy.label || "",
    condition: legacy.condition || "",
    classification: legacy.classification || "",
    short_description: legacy.description || "",
    description: legacy.description || "",
    is_available: true,
    is_active: true,
    is_featured: true,
    sale_price: null,
    show_price: false,
    price_text: legacy.price || "Consulte",
    payments: ["Cartão em até 18x", "Pix", "Dinheiro"],
    installments_max: 18,
    commercial_notes: "",
    whatsapp_url: legacy.whatsapp || "",
    colors: legacy.colors || ["Consulte cores"],
    specifications,
    highlights: legacy.highlights || [],
    differentiators_title: "Por que escolher",
    differentiators: [
      "Bateria de lítio 60V 25Ah",
      "Garantia e espaço para bateria extra",
      "Pagamento em até 18x no cartão"
    ],
    catalog_payment_text: legacy.callout || "Até 18x no cartão, Pix ou dinheiro.",
    image_alt: legacy.imageAlt || `${legacy.name} elétrica`,
    sort_order: index
  };
  const legacyImages = legacy.photos?.length ? legacy.photos : [legacy.image];
  const images = legacyImages.map((sourceUrl, imageIndex) => ({
    source_url: sourceUrl,
    storage_path: null,
    alt: legacy.imageAlt || `${legacy.name} elétrica`,
    sort_order: imageIndex,
    is_primary: sourceUrl === legacy.image || imageIndex === 0
  }));
  await request("/rest/v1/rpc/admin_save_product", {
    method: "POST",
    body: { p_product: product, p_images: images }
  });
  importedProducts += 1;
}

const reviews = seed.reviews.map((review, index) => ({
  source_key: `legacy-review-${String(index + 1).padStart(2, "0")}`,
  source: "legacy",
  customer_name: review.name,
  comment: review.text,
  rating: review.rating,
  review_date: review.relativeTime || "",
  sort_order: index,
  is_active: true
}));
const existingReviewKeys = new Set((await request("/rest/v1/customer_reviews?select=source_key"))
  .map((review) => review.source_key));
const newReviews = reviews.filter((review) => !existingReviewKeys.has(review.source_key));
if (newReviews.length) {
  await request("/rest/v1/customer_reviews?on_conflict=source_key", {
    method: "POST",
    body: newReviews,
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }
  });
}

const defaultSettings = [
  { key: "store_name", value: "RX Mobilidade Elétrica", is_public: true },
  { key: "whatsapp_url", value: seed.products[0]?.whatsapp || "", is_public: true },
  { key: "catalog_payment_text", value: seed.products[0]?.callout || "Até 18x no cartão, Pix ou dinheiro.", is_public: true },
  { key: "installments_max", value: 18, is_public: true }
];
const existingSettingKeys = new Set((await request("/rest/v1/site_settings?select=key")).map((setting) => setting.key));
const newSettings = defaultSettings.filter((setting) => !existingSettingKeys.has(setting.key));
if (newSettings.length) {
  await request("/rest/v1/site_settings?on_conflict=key", {
    method: "POST",
    body: newSettings,
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }
  });
}

console.log(`Imported ${importedProducts} products and ${newReviews.length} reviews. Existing records were preserved.`);
