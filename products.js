window.RX_PRODUCTS = [];
window.RX_SETTINGS = {};

function applyRxPublicSettings(settings) {
  const destination = settings.whatsapp_url;
  if (typeof destination !== "string" || !destination) return;
  let base;
  try {
    base = new URL(destination);
  } catch {
    return;
  }
  if (base.protocol !== "https:" || !["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(base.hostname)) return;
  document.querySelectorAll('a[href^="https://wa.me/"],a[href^="https://api.whatsapp.com/"],a[href^="https://web.whatsapp.com/"]').forEach((link) => {
    const original = new URL(link.href);
    const message = original.searchParams.get("text");
    const updated = new URL(base);
    if (message) updated.searchParams.set("text", message);
    link.href = updated.toString();
  });
}

window.loadRxProducts = async function ({ featuredOnly = false } = {}) {
  const query = featuredOnly ? "?featured=true" : "";
  const response = await fetch(`/api/products${query}`, { headers: { Accept: "application/json" } });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Não foi possível carregar o catálogo.");
  }
  if (!Array.isArray(result.products)) {
    throw new Error("A resposta do catálogo está em formato inválido.");
  }
  window.RX_PRODUCTS = result.products;
  window.RX_SETTINGS = result.settings || {};
  applyRxPublicSettings(window.RX_SETTINGS);
  return window.RX_PRODUCTS;
};
