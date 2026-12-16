import { HttpError, isUuid, validateArray, validateString } from "./supabase.mjs";

function stringList(value, label, max = 30) {
  return validateArray(value, label, { max }).map((item) => validateString(item, label, { required: true, max: 300 }));
}

export function validateProduct(body) {
  const slug = validateString(body.slug, "Slug", { required: true, max: 100 }).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new HttpError(400, "Slug deve conter apenas letras minúsculas, números e hífens.");
  }
  const salePrice = body.sale_price === "" || body.sale_price === null || body.sale_price === undefined
    ? null
    : Number(body.sale_price);
  if (salePrice !== null && (!Number.isFinite(salePrice) || salePrice < 0)) {
    throw new HttpError(400, "Preço de venda inválido.");
  }
  if (body.show_price === true && salePrice === null) {
    throw new HttpError(400, "Informe o preço de venda para exibir um valor numérico.");
  }
  const installments = Number(body.installments_max);
  if (!Number.isInteger(installments) || installments < 0 || installments > 60) {
    throw new HttpError(400, "O parcelamento máximo deve estar entre 0 e 60.");
  }
  const specifications = validateArray(body.specifications, "Especificações", { max: 50 }).map((item) => ({
    name: validateString(item?.name, "Nome da especificação", { required: true, max: 100 }),
    value: validateString(item?.value, "Valor da especificação", { required: true, max: 300 })
  }));
  const images = validateArray(body.images, "Imagens", { max: 20 }).map((image, index) => {
    const sourceUrl = image?.source_url
      ? validateString(image.source_url, "Imagem", { required: true, max: 400 })
      : null;
    const storagePath = image?.storage_path
      ? validateString(image.storage_path, "Caminho da imagem", { required: true, max: 300 })
      : null;
    if (Boolean(sourceUrl) === Boolean(storagePath)) {
      throw new HttpError(400, "Cada imagem precisa ter uma origem válida.");
    }
    if (sourceUrl && !/^assets\/[A-Za-z0-9._ -]+$/.test(sourceUrl)) {
      throw new HttpError(400, "A imagem local não é válida.");
    }
    if (storagePath && !/^[a-z0-9-]+\/[A-Za-z0-9._-]+$/.test(storagePath)) {
      throw new HttpError(400, "O caminho da imagem não é válido.");
    }
    return {
      source_url: sourceUrl,
      storage_path: storagePath,
      alt: validateString(image?.alt || body.image_alt || "", "Texto alternativo", { max: 300 }),
      sort_order: index,
      is_primary: image?.is_primary === true
    };
  });
  if (!images.length || images.filter((image) => image.is_primary).length !== 1) {
    throw new HttpError(400, "Adicione ao menos uma imagem e selecione uma imagem principal.");
  }

  const whatsappUrl = validateString(body.whatsapp_url || "", "WhatsApp", { max: 500 });
  if (whatsappUrl) {
    let parsed;
    try {
      parsed = new URL(whatsappUrl);
    } catch {
      throw new HttpError(400, "O link do WhatsApp não é válido.");
    }
    if (parsed.protocol !== "https:" || !["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(parsed.hostname)) {
      throw new HttpError(400, "Use um link HTTPS do WhatsApp.");
    }
  }

  const product = {
    id: body.id || null,
    slug,
    name: validateString(body.name, "Nome", { required: true, max: 120 }),
    category: validateString(body.category, "Categoria", { required: true, max: 80 }),
    model: validateString(body.model, "Modelo", { required: true, max: 120 }),
    power: validateString(body.power || "", "Potência", { max: 80 }),
    condition: validateString(body.condition || "", "Condição", { max: 80 }),
    classification: validateString(body.classification || "", "Classificação", { max: 120 }),
    short_description: validateString(body.short_description || "", "Descrição curta", { max: 500 }),
    description: validateString(body.description || "", "Descrição completa", { max: 5000 }),
    is_available: body.is_available === true,
    is_active: body.is_active === true,
    is_featured: body.is_featured === true,
    sale_price: salePrice,
    show_price: body.show_price === true,
    price_text: validateString(body.price_text || "Consulte", "Texto de preço", { max: 100 }),
    payments: stringList(body.payments || [], "Formas de pagamento"),
    installments_max: installments,
    commercial_notes: validateString(body.commercial_notes || "", "Observações comerciais", { max: 1000 }),
    whatsapp_url: whatsappUrl,
    colors: stringList(body.colors || [], "Cores"),
    specifications,
    highlights: stringList(body.highlights || [], "Destaques"),
    differentiators_title: validateString(body.differentiators_title || "Por que escolher", "Título dos diferenciais", { max: 150 }),
    differentiators: stringList(body.differentiators || [], "Diferenciais"),
    catalog_payment_text: validateString(body.catalog_payment_text || "", "Texto de pagamento", { max: 200 }),
    image_alt: validateString(body.image_alt || "", "Texto alternativo", { max: 300 }),
    sort_order: Number.isInteger(Number(body.sort_order)) ? Number(body.sort_order) : 0
  };
  if (product.id && !isUuid(product.id)) throw new HttpError(400, "Identificador do produto inválido.");
  return { product, images };
}

export function validateReview(body) {
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, "A nota deve estar entre 1 e 5 estrelas.");
  }
  return {
    customer_name: validateString(body.customer_name, "Nome do cliente", { required: true, max: 120 }),
    comment: validateString(body.comment, "Comentário", { required: true, max: 5000 }),
    rating,
    review_date: validateString(body.review_date || "", "Data da avaliação", { max: 200 }),
    is_active: body.is_active === true
  };
}
