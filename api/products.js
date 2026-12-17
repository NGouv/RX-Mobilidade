import { getSupabaseConfig, HttpError, sendError, requireMethod, supabaseRequest } from "../lib/server/supabase.mjs";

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

function publicStringList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => {
    if (typeof item === "string") return item;
    return typeof item?.name === "string" ? item.name : "";
  }).filter(Boolean);
}

function publicSpecifications(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item.name === "string"
      && (typeof item.value === "string" || typeof item.value === "number"))
    .map(({ name, value: specificationValue }) => ({ name, value: String(specificationValue) }));
}

function publicProduct(product, supabaseUrl) {
  const sortedImages = [...(product.product_images || [])]
    .sort((a, b) => a.sort_order - b.sort_order);
  const primary = sortedImages.find((image) => image.is_primary) || sortedImages[0];
  const images = sortedImages
    .map((image) => ({
      url: imageUrl(image, supabaseUrl),
      alt: typeof image.alt === "string" ? image.alt : "",
      color: typeof image.color === "string" ? image.color : ""
    }));
  const primaryImageUrl = primary ? imageUrl(primary, supabaseUrl) : "";
  const powerNumber = Number.parseInt(String(product.power).replace(/[^\d]/g, ""), 10) || 0;
  const specifications = publicSpecifications(product.specifications);
  const price = product.show_price === true && product.sale_price !== null && product.sale_price !== undefined
    ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(product.sale_price))
    : product.price_text;

  return {
    slug: product.slug,
    name: product.name,
    category: product.category,
    model: product.model,
    condition: product.condition,
    classification: product.classification,
    short_description: product.short_description,
    description: product.description || product.short_description,
    is_available: product.is_available,
    label: product.power,
    power: powerNumber,
    autonomy: findSpec(specifications, ["Autonomia"], "Consulte"),
    maxSpeed: findSpec(specifications, ["Velocidade máxima", "Velocidade"], "Consulte"),
    battery: findSpec(specifications, ["Bateria"], "Consulte"),
    rechargeTime: findSpec(specifications, ["Tempo de recarga"], "Consulte"),
    maxLoad: findSpec(specifications, ["Carga máxima", "Capacidade"], "Consulte"),
    weight: findSpec(specifications, ["Peso"], "Consulte"),
    tire: findSpec(specifications, ["Aro/pneu", "Aro", "Pneu"], "Consulte"),
    price,
    callout: product.catalog_payment_text,
    image: primaryImageUrl,
    imageAlt: primary?.alt || product.image_alt || product.name,
    photos: images.map((image) => image.url),
    gallery: images,
    colors: publicStringList(product.colors),
    specifications,
    payments: publicStringList(product.payments),
    highlights: publicStringList(product.highlights),
    differentials: publicStringList(product.differentiators),
    differentialsTitle: product.differentiators_title
  };
}

export default async function handler(request, response) {
  try {
    requireMethod(request, ["GET"]);
    const query = new URL(request.url, `https://${request.headers.host || "localhost"}`).searchParams;
    const featured = query.get("featured");
    if (featured !== null && featured !== "true" && featured !== "false") {
      throw new HttpError(400, "Filtro de destaque inválido.");
    }
    const { url } = getSupabaseConfig();
    const productFilters = new URLSearchParams({
      select: "slug,name,category,model,power,condition,classification,short_description,description,is_available,is_featured,show_price,sale_price,price_text,payments,whatsapp_url,colors,specifications,highlights,differentiators_title,differentiators,catalog_payment_text,image_alt,product_images(source_url,storage_path,alt,sort_order,is_primary)",
      is_active: "eq.true",
      order: "sort_order.asc,created_at.asc"
    });
    if (featured === "true") productFilters.set("is_featured", "eq.true");
    const [productsResult, settingsResult] = await Promise.all([
      supabaseRequest(`/rest/v1/products?${productFilters}`, { serviceRole: false }),
      supabaseRequest("/rest/v1/site_settings?select=key,value&is_public=eq.true&key=in.(whatsapp_url,catalog_payment_text)", { serviceRole: false })
    ]);
    const publicSettings = new Set(["whatsapp_url", "catalog_payment_text"]);
    const settings = Object.fromEntries((settingsResult.data || [])
      .filter((item) => publicSettings.has(item.key))
      .map((item) => [item.key, item.value]));
    return response.status(200).json({
      products: (productsResult.data || []).map((product) => publicProduct(product, url)),
      settings
    });
  } catch (error) {
    return sendError(response, error);
  }
}
