import { getSupabaseConfig, sendError, requireMethod, supabaseRequest } from "../lib/server/supabase.mjs";

function imageUrl(image, supabaseUrl) {
  if (image.storage_path) {
    const path = image.storage_path.split("/").map(encodeURIComponent).join("/");
    return `${supabaseUrl}/storage/v1/object/public/product-images/${path}`;
  }
  return image.source_url || "";
}

function findSpec(specifications, names, fallback = "") {
  const wanted = names.map((name) => name.toLowerCase());
  const match = specifications.find((item) => wanted.includes(String(item.name || "").toLowerCase()));
  return match?.value || fallback;
}

function publicProduct(product, supabaseUrl) {
  const images = [...(product.product_images || [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((image) => ({ ...image, url: imageUrl(image, supabaseUrl) }));
  const primary = images.find((image) => image.is_primary) || images[0];
  const powerNumber = Number.parseInt(String(product.power).replace(/[^\d]/g, ""), 10) || 0;
  const price = product.show_price && product.sale_price !== null
    ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(product.sale_price)
    : product.price_text;

  return {
    ...product,
    label: product.power,
    power: powerNumber,
    autonomy: findSpec(product.specifications, ["Autonomia"], "Consulte"),
    maxSpeed: findSpec(product.specifications, ["Velocidade máxima", "Velocidade"], "Consulte"),
    battery: findSpec(product.specifications, ["Bateria"], "Consulte"),
    rechargeTime: findSpec(product.specifications, ["Tempo de recarga"], "Consulte"),
    maxLoad: findSpec(product.specifications, ["Carga máxima", "Capacidade"], "Consulte"),
    weight: findSpec(product.specifications, ["Peso"], "Consulte"),
    tire: findSpec(product.specifications, ["Aro/pneu", "Aro", "Pneu"], "Consulte"),
    description: product.description || product.short_description,
    price,
    callout: product.catalog_payment_text,
    image: primary?.url || "",
    imageAlt: primary?.alt || product.image_alt || product.name,
    photos: images.map((image) => image.url),
    gallery: images,
    colors: product.colors || [],
    highlights: product.highlights || [],
    differentials: product.differentiators || [],
    differentialsTitle: product.differentiators_title
  };
}

export default async function handler(request, response) {
  try {
    requireMethod(request, ["GET"]);
    const { url } = getSupabaseConfig();
    const query = new URL(request.url, `https://${request.headers.host || "localhost"}`).searchParams;
    const productFilters = new URLSearchParams({
      select: "*,product_images(id,source_url,storage_path,alt,sort_order,is_primary)",
      is_active: "eq.true",
      order: "sort_order.asc,created_at.asc"
    });
    if (query.get("featured") === "true") productFilters.set("is_featured", "eq.true");
    const [productsResult, settingsResult] = await Promise.all([
      supabaseRequest(`/rest/v1/products?${productFilters}`, { serviceRole: false }),
      supabaseRequest("/rest/v1/site_settings?select=key,value&is_public=eq.true", { serviceRole: false })
    ]);
    const settings = Object.fromEntries((settingsResult.data || []).map((item) => [item.key, item.value]));
    return response.status(200).json({
      products: (productsResult.data || []).map((product) => publicProduct(product, url)),
      settings
    });
  } catch (error) {
    return sendError(response, error);
  }
}
