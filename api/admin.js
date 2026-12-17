import { randomUUID } from "node:crypto";
import {
  assertAdminAccount,
  clearSessionCookie,
  getRequestUrl,
  getSupabaseConfig,
  HttpError,
  isUuid,
  requireAdmin,
  requireMethod,
  requireSameOrigin,
  sendError,
  setSessionCookie,
  supabaseRequest,
  validateString
} from "../lib/server/supabase.mjs";
import { validateProduct, validateReview } from "../lib/server/admin-validation.mjs";

const imageBucket = "product-images";
const imageMimeTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"]
]);

function requestBody(request) {
  if (!request.body || typeof request.body !== "object" || Array.isArray(request.body)) {
    throw new HttpError(400, "Corpo da solicitação inválido.");
  }
  return request.body;
}

function getSafeAuthErrorCode(payload) {
  const code = [payload?.code, payload?.error_code, payload?.error]
    .find((value) => typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(value));
  return code || "unspecified";
}

async function login(request, response) {
  requireMethod(request, ["POST"]);
  requireSameOrigin(request);
  const body = requestBody(request);
  const email = validateString(body.email, "E-mail", { required: true, max: 254 });
  if (typeof body.password !== "string" || !body.password || body.password.length > 256) {
    throw new HttpError(400, "Senha inválida.");
  }
  const password = body.password;
  const config = getSupabaseConfig();
  const authResponse = await fetch(`${config.url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: config.anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  let session;
  try {
    session = await authResponse.json();
  } catch {
    if (authResponse.ok) {
      throw new HttpError(502, "O serviço de autenticação retornou uma resposta inválida.");
    }
    session = null;
  }
  if (!authResponse.ok) {
    const diagnostic = {
      supabaseStatus: authResponse.status,
      code: getSafeAuthErrorCode(session)
    };
    const diagnosticResponse = process.env.RX_ADMIN_AUTH_DIAGNOSTICS === "true"
      ? { diagnostic }
      : {};
    console.warn("RX admin Supabase Auth login rejected", diagnostic);
    if (authResponse.status === 429) {
      return response.status(429).json({
        error: "Muitas tentativas de login. Aguarde antes de tentar novamente.",
        ...diagnosticResponse
      });
    }
    if (authResponse.status >= 500) {
      return response.status(502).json({
        error: "O serviço de autenticação está temporariamente indisponível.",
        ...diagnosticResponse
      });
    }
    return response.status(401).json({
      error: "E-mail ou senha incorretos.",
      ...diagnosticResponse
    });
  }
  assertAdminAccount(session.user);
  if (!session.access_token) throw new HttpError(502, "O serviço de autenticação não retornou uma sessão válida.");
  const maxAge = Math.min(Number(session.expires_in) || 3600, 3600);
  setSessionCookie(response, request, session.access_token, maxAge);
  return response.status(200).json({ email: session.user.email, expiresIn: maxAge });
}

async function createSignedUpload(request) {
  const body = requestBody(request);
  const slug = validateString(body.slug, "Slug", { required: true, max: 100 }).toLowerCase();
  const contentType = validateString(body.contentType, "Tipo de imagem", { required: true, max: 100 });
  const extension = imageMimeTypes.get(contentType);
  if (!extension || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new HttpError(400, "Formato de imagem ou produto não permitido.");
  }
  const storagePath = `${slug}/${randomUUID()}.${extension}`;
  const { url } = getSupabaseConfig();
  const { data } = await supabaseRequest(`/storage/v1/object/upload/sign/${imageBucket}/${storagePath}`, {
    method: "POST",
    body: { upsert: false }
  });
  if (!data?.url) throw new HttpError(502, "Não foi possível criar o link seguro para a imagem.");
  const signedUrlBase = data.url.startsWith("http")
    ? data.url
    : `${url}/storage/v1${data.url}`;
  const signedUrl = new URL(signedUrlBase);
  if (data.token && !signedUrl.searchParams.has("token")) signedUrl.searchParams.set("token", data.token);
  const encodedPath = storagePath.split("/").map(encodeURIComponent).join("/");
  return {
    signedUrl: signedUrl.toString(),
    storagePath,
    publicUrl: `${url}/storage/v1/object/public/${imageBucket}/${encodedPath}`
  };
}

async function deleteStorageObject(storagePath) {
  if (!/^[a-z0-9-]+\/[A-Za-z0-9._-]+$/.test(storagePath)) {
    throw new HttpError(400, "Caminho de imagem inválido.");
  }
  const { data: references } = await supabaseRequest(
    `/rest/v1/product_images?select=id&storage_path=eq.${encodeURIComponent(storagePath)}`
  );
  if (references?.length) throw new HttpError(409, "A imagem já está associada a um produto salvo.");
  await supabaseRequest(`/storage/v1/object/${imageBucket}`, {
    method: "DELETE",
    body: { prefixes: [storagePath] }
  });
}

async function deleteStorageObjects(storagePaths) {
  const paths = storagePaths.filter(Boolean);
  if (!paths.length) return;
  await supabaseRequest(`/storage/v1/object/${imageBucket}`, {
    method: "DELETE",
    body: { prefixes: paths }
  });
}

async function handleProducts(request, response, query) {
  const id = query.get("id");
  if (request.method === "GET") {
    const { url } = getSupabaseConfig();
    const { data } = await supabaseRequest(
      "/rest/v1/products?select=*,product_images(id,source_url,storage_path,alt,sort_order,is_primary)&order=sort_order.asc,created_at.asc"
    );
    const products = (data || []).map((product) => ({
      ...product,
      product_images: (product.product_images || []).map((image) => ({
        ...image,
        public_url: image.storage_path
          ? `${url}/storage/v1/object/public/${imageBucket}/${image.storage_path.split("/").map(encodeURIComponent).join("/")}`
          : image.source_url
      }))
    }));
    return response.status(200).json({ products });
  }
  if (request.method === "POST" || request.method === "PUT") {
    const { product, images } = validateProduct(requestBody(request));
    if (request.method === "POST" && product.id) throw new HttpError(400, "Não envie um identificador ao cadastrar.");
    if (request.method === "PUT" && (!id || !isUuid(id) || product.id !== id)) {
      throw new HttpError(400, "Identificador de edição inválido.");
    }
    let previousStoragePaths = [];
    if (request.method === "PUT") {
      const { data: previousImages } = await supabaseRequest(
        `/rest/v1/product_images?select=storage_path&product_id=eq.${id}`
      );
      previousStoragePaths = (previousImages || []).map((image) => image.storage_path).filter(Boolean);
    }
    const { data } = await supabaseRequest("/rest/v1/rpc/admin_save_product", {
      method: "POST",
      body: { p_product: product, p_images: images }
    });
    const retainedStoragePaths = new Set(images.map((image) => image.storage_path).filter(Boolean));
    const removedPaths = previousStoragePaths.filter((path) => !retainedStoragePaths.has(path));
    let warning = "";
    if (removedPaths.length) {
      try {
        await deleteStorageObjects(removedPaths);
      } catch (error) {
        console.error("Product saved but removed image files could not be deleted.", error);
        warning = "Produto salvo, mas não foi possível limpar uma ou mais imagens antigas.";
      }
    }
    return response.status(request.method === "POST" ? 201 : 200).json({ id: data, warning });
  }
  if (request.method === "DELETE") {
    if (!id || !isUuid(id)) throw new HttpError(400, "Identificador de produto inválido.");
    const { data: images } = await supabaseRequest(
      `/rest/v1/product_images?select=storage_path&product_id=eq.${id}`
    );
    const { data: removedProducts } = await supabaseRequest(`/rest/v1/products?id=eq.${id}`, {
      method: "DELETE",
      headers: { Prefer: "return=representation" }
    });
    if (!removedProducts?.length) throw new HttpError(404, "Produto não encontrado.");
    const storagePaths = (images || []).map((image) => image.storage_path).filter(Boolean);
    let warning = "";
    if (storagePaths.length) {
      try {
        await deleteStorageObjects(storagePaths);
      } catch (error) {
        console.error("Product removed but its image files could not be deleted.", error);
        warning = "Produto removido, mas não foi possível limpar todos os arquivos de imagem.";
      }
    }
    return warning
      ? response.status(200).json({ warning })
      : response.status(204).end();
  }
  throw new HttpError(405, "Método não permitido.");
}

async function handleReviews(request, response, query) {
  const id = query.get("id");
  if (request.method === "GET") {
    const { data } = await supabaseRequest(
      "/rest/v1/customer_reviews?select=*&order=sort_order.asc,created_at.desc"
    );
    return response.status(200).json({ reviews: data || [] });
  }
  if (request.method === "POST" || request.method === "PUT") {
    const review = validateReview(requestBody(request));
    if (request.method === "POST") {
      const { data: latestReviews } = await supabaseRequest(
        "/rest/v1/customer_reviews?select=sort_order&order=sort_order.desc&limit=1"
      );
      const sortOrder = (latestReviews?.[0]?.sort_order ?? -1) + 1;
      const { data } = await supabaseRequest("/rest/v1/customer_reviews", {
        method: "POST",
        body: { ...review, source: "manual", sort_order: sortOrder },
        headers: { Prefer: "return=representation" }
      });
      return response.status(201).json({ review: data?.[0] });
    }
    if (!id || !isUuid(id)) throw new HttpError(400, "Identificador de avaliação inválido.");
    const { data } = await supabaseRequest(`/rest/v1/customer_reviews?id=eq.${id}`, {
      method: "PATCH",
      body: review,
      headers: { Prefer: "return=representation" }
    });
    if (!data?.length) throw new HttpError(404, "Avaliação não encontrada.");
    return response.status(200).json({ review: data[0] });
  }
  if (request.method === "DELETE") {
    if (!id || !isUuid(id)) throw new HttpError(400, "Identificador de avaliação inválido.");
    const { data } = await supabaseRequest(`/rest/v1/customer_reviews?id=eq.${id}`, {
      method: "DELETE",
      headers: { Prefer: "return=representation" }
    });
    if (!data?.length) throw new HttpError(404, "Avaliação não encontrada.");
    return response.status(204).end();
  }
  throw new HttpError(405, "Método não permitido.");
}

async function handleSettings(request, response) {
  if (request.method === "GET") {
    const { data } = await supabaseRequest("/rest/v1/site_settings?select=*&order=key.asc");
    return response.status(200).json({ settings: data || [] });
  }
  if (request.method === "PUT") {
    const { settings } = requestBody(request);
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
      throw new HttpError(400, "Configurações inválidas.");
    }
    const allowedKeys = new Set(["store_name", "whatsapp_url", "catalog_payment_text", "installments_max"]);
    const rows = Object.entries(settings).map(([key, value]) => {
      if (!allowedKeys.has(key)) throw new HttpError(400, `A configuração ${key} não pode ser editada.`);
      let normalized = value;
      if (key === "installments_max") {
        normalized = Number(value);
        if (!Number.isInteger(normalized) || normalized < 0 || normalized > 60) {
          throw new HttpError(400, "O parcelamento máximo deve estar entre 0 e 60.");
        }
      } else {
        normalized = validateString(String(value), key, { max: key === "catalog_payment_text" ? 200 : 500 });
        if (key === "whatsapp_url" && normalized) {
          let parsed;
          try {
            parsed = new URL(normalized);
          } catch {
            throw new HttpError(400, "O link padrão do WhatsApp não é válido.");
          }
          if (parsed.protocol !== "https:" || !["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(parsed.hostname)) {
            throw new HttpError(400, "Use um link HTTPS do WhatsApp.");
          }
        }
      }
      return { key, value: normalized, is_public: true };
    });
    const { data } = await supabaseRequest("/rest/v1/site_settings?on_conflict=key", {
      method: "POST",
      body: rows,
      headers: { Prefer: "resolution=merge-duplicates,return=representation" }
    });
    return response.status(200).json({ settings: data || [] });
  }
  throw new HttpError(405, "Método não permitido.");
}

export default async function handler(request, response) {
  try {
    const query = getRequestUrl(request).searchParams;
    const action = query.get("action");
    if (action === "login") return await login(request, response);
    if (action === "logout") {
      requireMethod(request, ["POST"]);
      requireSameOrigin(request);
      clearSessionCookie(response, request);
      return response.status(204).end();
    }
    if (action === "session") {
      requireMethod(request, ["GET"]);
      const { user } = await requireAdmin(request);
      return response.status(200).json({ email: user.email });
    }

    requireMethod(request, ["GET", "POST", "PUT", "DELETE"]);
    if (request.method !== "GET") requireSameOrigin(request);
    await requireAdmin(request);
    const resource = query.get("resource");
    if (resource === "products") return await handleProducts(request, response, query);
    if (resource === "reviews") return await handleReviews(request, response, query);
    if (resource === "settings") return await handleSettings(request, response);
    if (resource === "images" && request.method === "POST") {
      const body = requestBody(request);
      if (body.action === "sign") return response.status(200).json(await createSignedUpload(request));
      if (body.action === "delete") {
        await deleteStorageObject(validateString(body.storagePath, "Caminho da imagem", { required: true, max: 300 }));
        return response.status(204).end();
      }
    }
    throw new HttpError(404, "Recurso administrativo não encontrado.");
  } catch (error) {
    return sendError(response, error);
  }
}
