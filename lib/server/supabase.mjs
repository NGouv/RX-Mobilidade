export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey || !serviceRoleKey) {
    throw new HttpError(503, "Configure SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY na Vercel.");
  }
  return { url: url.replace(/\/+$/, ""), anonKey, serviceRoleKey };
}

export async function supabaseRequest(path, options = {}) {
  const config = getSupabaseConfig();
  const useServiceRole = options.serviceRole !== false;
  const apiKey = useServiceRole ? config.serviceRoleKey : config.anonKey;
  const headers = {
    apikey: apiKey,
    ...(options.headers || {})
  };
  const bearerToken = options.accessToken || (apiKey.startsWith("eyJ") ? apiKey : "");
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
  if (options.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${config.url}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  const text = await response.text();
  let result = null;
  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      result = text;
    }
  }
  if (!response.ok) {
    const message = typeof result === "object" && result
      ? result.message || result.msg || result.error_description || result.error || "Supabase request failed."
      : "Supabase request failed.";
    throw new HttpError(response.status >= 400 && response.status < 500 ? response.status : 502, message);
  }
  return { data: result, response };
}

export function sendError(response, error) {
  if (error instanceof HttpError) {
    return response.status(error.status).json({ error: error.message });
  }
  console.error("RX admin API error", error);
  return response.status(500).json({ error: "Ocorreu um erro interno. Tente novamente." });
}

export function requireMethod(request, methods) {
  if (!methods.includes(request.method)) {
    throw new HttpError(405, "Método não permitido.");
  }
}

export function getRequestUrl(request) {
  return new URL(request.url, `https://${request.headers.host || "localhost"}`);
}

export function requireSameOrigin(request) {
  const origin = request.headers.origin;
  const host = request.headers["x-forwarded-host"] || request.headers.host;
  if (!origin || !host) {
    throw new HttpError(403, "Origem da solicitação não autorizada.");
  }
  try {
    if (new URL(origin).host !== host) {
      throw new HttpError(403, "Origem da solicitação não autorizada.");
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(403, "Origem da solicitação não autorizada.");
  }
}

export function assertAdminAccount(user) {
  if (!user?.email_confirmed_at) {
    throw new HttpError(403, "Confirme o e-mail da conta no Supabase antes de entrar.");
  }
  if (user.app_metadata?.role !== "admin") {
    throw new HttpError(
      403,
      "A conta autenticou, mas ainda não tem app_metadata.role = admin. Execute supabase/grant-admin-role.sql para esta conta e entre novamente."
    );
  }
}

function getCookie(request, name) {
  const cookie = request.headers.cookie || "";
  const entry = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!entry) return "";
  try {
    return decodeURIComponent(entry.slice(name.length + 1));
  } catch {
    return "";
  }
}

export async function requireAdmin(request) {
  const token = getCookie(request, "rx_admin_session");
  if (!token) throw new HttpError(401, "Sessão encerrada. Entre novamente.");
  const { url, anonKey } = getSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` }
  });
  if (!response.ok) throw new HttpError(401, "Sessão inválida ou expirada. Entre novamente.");
  const user = await response.json();
  assertAdminAccount(user);
  return { user, token };
}

export function setSessionCookie(response, request, token, maxAge) {
  const forwardedProto = request.headers["x-forwarded-proto"];
  const secure = forwardedProto === "https" || request.headers.host?.endsWith(".vercel.app");
  response.setHeader(
    "Set-Cookie",
    `rx_admin_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=${maxAge}${secure ? "; Secure" : ""}`
  );
}

export function clearSessionCookie(response, request) {
  const secure = request.headers["x-forwarded-proto"] === "https" || request.headers.host?.endsWith(".vercel.app");
  response.setHeader(
    "Set-Cookie",
    `rx_admin_session=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0${secure ? "; Secure" : ""}`
  );
}

export function validateString(value, label, options = {}) {
  if (typeof value !== "string") throw new HttpError(400, `${label} deve ser texto.`);
  const trimmed = value.trim();
  if (options.required && !trimmed) throw new HttpError(400, `${label} é obrigatório.`);
  if (trimmed.length > (options.max || 1000)) throw new HttpError(400, `${label} excede o limite permitido.`);
  return trimmed;
}

export function validateArray(value, label, options = {}) {
  if (!Array.isArray(value) || value.length > (options.max || 50)) {
    throw new HttpError(400, `${label} deve ser uma lista válida.`);
  }
  return value;
}

export function isUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
