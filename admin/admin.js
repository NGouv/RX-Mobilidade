const state = {
  email: "",
  products: [],
  reviews: [],
  settings: {},
  view: "dashboard",
  productId: null,
  reviewId: null,
  images: [],
  newUploads: new Set()
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const loginView = $("#login-view");
const appView = $("#app-view");
const toast = $("#admin-toast");
const loading = $("#admin-loading");
const productForm = $("#product-form");
const productEditor = $("#product-editor");
const reviewEditor = $("#review-editor");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    method: options.method || "GET",
    credentials: "same-origin",
    headers: options.body === undefined ? {} : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return null;
  const text = await response.text();
  let result = {};
  if (text) {
    try {
      result = JSON.parse(text);
    } catch {
      result = { error: "O servidor retornou uma resposta inválida." };
    }
  }
  if (!response.ok) {
    const diagnostic = result.diagnostic;
    const hasSafeDiagnostic = diagnostic
      && Number.isInteger(diagnostic.supabaseStatus)
      && diagnostic.supabaseStatus >= 100
      && diagnostic.supabaseStatus <= 599
      && typeof diagnostic.code === "string"
      && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(diagnostic.code);
    const message = result.error || "A solicitação não foi concluída.";
    throw new Error(hasSafeDiagnostic
      ? `${message} (Supabase HTTP ${diagnostic.supabaseStatus}; código ${diagnostic.code})`
      : message);
  }
  return result;
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.toggle("is-error", isError);
  toast.classList.add("is-visible");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("is-visible"), 4200);
}

function setFormMessage(element, message, isError = true) {
  element.textContent = message;
  element.style.color = isError ? "#f0a08d" : "#8bd5a0";
}

function setBusy(button, busy, label) {
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.textContent = label;
    button.disabled = true;
  } else {
    button.textContent = button.dataset.originalText || label;
    button.disabled = false;
  }
}

function lines(value) {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function slugify(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function setView(view) {
  state.view = view;
  $$(".admin-view").forEach((section) => section.classList.toggle("is-visible", section.id === `view-${view}`));
  $$(".admin-navigation [data-view]").forEach((button) => button.classList.toggle("is-current", button.dataset.view === view));
  $("#page-title").textContent = ({ dashboard: "Visão geral", products: "Produtos", reviews: "Avaliações", settings: "Configurações" })[view];
}

function renderDashboard() {
  $("#stat-products").textContent = state.products.filter((product) => product.is_active).length;
  $("#stat-featured").textContent = state.products.filter((product) => product.is_active && product.is_featured).length;
  $("#stat-reviews").textContent = state.reviews.filter((review) => review.is_active).length;
}

function productImage(product) {
  const images = [...(product.product_images || [])].sort((a, b) => a.sort_order - b.sort_order);
  return images.find((image) => image.is_primary) || images[0] || {};
}

function renderProductRows() {
  const search = $("#product-search").value.trim().toLocaleLowerCase("pt-BR");
  const category = $("#product-category-filter").value;
  const status = $("#product-status-filter").value;
  const products = state.products.filter((product) => {
    const matchesSearch = `${product.name} ${product.model} ${product.slug}`.toLocaleLowerCase("pt-BR").includes(search);
    const matchesCategory = !category || product.category === category;
    const matchesStatus = !status
      || (status === "published" && product.is_active)
      || (status === "inactive" && !product.is_active)
      || (status === "available" && product.is_available)
      || (status === "unavailable" && !product.is_available);
    return matchesSearch && matchesCategory && matchesStatus;
  });
  $("#products-empty").hidden = products.length > 0;
  $("#products-table-body").innerHTML = products.map((product) => {
    const image = productImage(product);
    const src = image.public_url || image.source_url || "";
    return `<tr>
      <td><div class="admin-product-name"><img src="${escapeHtml(src)}" alt="" loading="lazy"><span><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.model)} · ${escapeHtml(product.power)}</small></span></div></td>
      <td>${escapeHtml(product.category)}</td>
      <td><span class="admin-badge ${product.is_active ? "is-active" : ""}">${product.is_active ? "Publicado" : "Desativado"}</span><br><span class="admin-badge ${product.is_available ? "is-active" : ""}">${product.is_available ? "Disponível" : "Indisponível"}</span></td>
      <td><span class="admin-badge ${product.is_featured ? "is-featured" : ""}">${product.is_featured ? "Destaque" : "—"}</span></td>
      <td><div class="admin-row-actions"><button type="button" data-product-action="edit" data-id="${escapeHtml(product.id)}">Editar</button><button type="button" data-product-action="delete" data-id="${escapeHtml(product.id)}">Excluir</button></div></td>
    </tr>`;
  }).join("");
  const categories = [...new Set(state.products.map((product) => product.category).filter(Boolean))].sort();
  const categorySelect = $("#product-category-filter");
  const selected = categorySelect.value;
  categorySelect.innerHTML = '<option value="">Todas</option>' + categories.map((item) =>
    `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`
  ).join("");
  categorySelect.value = categories.includes(selected) ? selected : "";
}

function renderReviews() {
  const search = $("#review-search").value.trim().toLocaleLowerCase("pt-BR");
  const status = $("#review-status-filter").value;
  const reviews = state.reviews.filter((review) => {
    const matchesSearch = `${review.customer_name} ${review.comment}`.toLocaleLowerCase("pt-BR").includes(search);
    const matchesStatus = !status || (status === "active" ? review.is_active : !review.is_active);
    return matchesSearch && matchesStatus;
  });
  $("#reviews-empty").hidden = reviews.length > 0;
  $("#review-list").innerHTML = reviews.map((review) => `
    <article class="admin-review-card">
      <div>
        <div class="admin-review-meta"><span class="admin-stars" aria-label="${review.rating} de 5 estrelas">${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</span><span class="admin-badge ${review.is_active ? "is-active" : ""}">${review.is_active ? "Ativa" : "Desativada"}</span></div>
        <h3>${escapeHtml(review.customer_name)}</h3>
        <p>${escapeHtml(review.comment)}</p>
        <small>${escapeHtml(review.review_date || "Data não informada")} · Origem: ${escapeHtml(review.source || "manual")}</small>
      </div>
      <div class="admin-row-actions">
        <button type="button" data-review-action="toggle" data-id="${escapeHtml(review.id)}">${review.is_active ? "Desativar" : "Ativar"}</button>
        <button type="button" data-review-action="edit" data-id="${escapeHtml(review.id)}">Editar</button>
        <button type="button" data-review-action="delete" data-id="${escapeHtml(review.id)}">Excluir</button>
      </div>
    </article>
  `).join("");
}

async function loadData() {
  loading.hidden = false;
  try {
    const [products, reviews, settings] = await Promise.all([
      api("/api/admin?resource=products"),
      api("/api/admin?resource=reviews"),
      api("/api/admin?resource=settings")
    ]);
    state.products = products.products || [];
    state.reviews = reviews.reviews || [];
    state.settings = Object.fromEntries((settings.settings || []).map((setting) => [setting.key, setting.value]));
    renderProductRows();
    renderReviews();
    renderDashboard();
    fillSettingsForm();
  } finally {
    loading.hidden = true;
  }
}

function showApp(email) {
  state.email = email;
  $("#admin-user").textContent = email;
  loginView.hidden = true;
  appView.hidden = false;
  setView("dashboard");
  return loadData().catch((error) => {
    showToast(error.message, true);
  });
}

function setField(name, value) {
  const field = productForm.elements.namedItem(name);
  if (!field) return;
  if (field.type === "checkbox") field.checked = Boolean(value);
  else field.value = value ?? "";
}

function renderImages() {
  const gallery = $("#product-image-gallery");
  gallery.innerHTML = state.images.map((image, index) => `
    <article class="admin-image-card ${image.is_primary ? "is-primary" : ""}">
      <img src="${escapeHtml(image.url || image.source_url || "")}" alt="${escapeHtml(image.alt || "")}">
      <footer>
        <label><input type="radio" name="primary-image" value="${index}" ${image.is_primary ? "checked" : ""}> Imagem principal</label>
        <div class="admin-image-actions">
          <button type="button" data-image-action="up" data-index="${index}" aria-label="Mover imagem para cima">↑</button>
          <button type="button" data-image-action="down" data-index="${index}" aria-label="Mover imagem para baixo">↓</button>
          <button type="button" data-image-action="remove" data-index="${index}" aria-label="Remover imagem">×</button>
        </div>
      </footer>
    </article>
  `).join("");
}

function renderSpecifications(items = []) {
  $("#specification-list").innerHTML = "";
  items.forEach((item) => addRepeatRow("specification", item.name, item.value));
}

function renderTextList(type, items = []) {
  const container = $(`#${type}-list`);
  container.innerHTML = "";
  items.forEach((item) => addRepeatRow(type, "", item));
}

function addRepeatRow(type, name = "", value = "") {
  const isSpecification = type === "specification";
  const container = $(`#${type === "specification" ? "specification" : type}-list`);
  const row = document.createElement("div");
  row.className = `admin-repeat-row${isSpecification ? "" : " single"}`;
  row.innerHTML = `${isSpecification
    ? `<input data-field="name" maxlength="100" placeholder="Especificação" value="${escapeHtml(name)}"><input data-field="value" maxlength="300" placeholder="Valor" value="${escapeHtml(value)}">`
    : `<input data-field="value" maxlength="300" placeholder="${type === "highlight" ? "Ex.: Zero gasolina" : "Ex.: Bateria de lítio 60V 25Ah"}" value="${escapeHtml(value)}">`
  }<div class="admin-image-actions"><button type="button" data-list-action="up" aria-label="Mover para cima">↑</button><button type="button" data-list-action="down" aria-label="Mover para baixo">↓</button><button type="button" data-list-action="remove" aria-label="Remover">×</button></div>`;
  container.append(row);
}

function switchProductTab(tab) {
  $$("[data-product-tab]").forEach((button) => button.classList.toggle("is-current", button.dataset.productTab === tab));
  $$("[data-product-pane]").forEach((pane) => pane.classList.toggle("is-visible", pane.dataset.productPane === tab));
}

function resetProductEditor(product = null) {
  productForm.reset();
  state.productId = product?.id || null;
  state.images = (product?.product_images || []).sort((a, b) => a.sort_order - b.sort_order).map((image) => ({
    source_url: image.source_url || null,
    storage_path: image.storage_path || null,
    url: image.public_url || image.source_url || "",
    alt: image.alt || "",
    is_primary: image.is_primary
  }));
  state.newUploads.clear();
  productForm.elements.name.value = product?.name || "";
  productForm.elements.slug.value = product?.slug || "";
  productForm.elements.slug.dataset.userEdited = "false";
  productForm.elements.category.value = product?.category || "";
  productForm.elements.model.value = product?.model || product?.name || "";
  setField("power", product?.power || "");
  setField("condition", product?.condition || "");
  setField("classification", product?.classification || "");
  setField("sort_order", product?.sort_order ?? state.products.length);
  setField("short_description", product?.short_description || "");
  setField("description", product?.description || "");
  setField("is_available", product?.is_available ?? true);
  setField("is_active", product?.is_active ?? true);
  setField("is_featured", product?.is_featured ?? false);
  setField("sale_price", product?.sale_price ?? "");
  setField("show_price", product?.show_price ?? false);
  setField("price_text", product?.price_text || "Consulte");
  setField("installments_max", product?.installments_max ?? state.settings.installments_max ?? 18);
  setField("catalog_payment_text", product?.catalog_payment_text || state.settings.catalog_payment_text || "");
  setField("whatsapp_url", product?.whatsapp_url || state.settings.whatsapp_url || "");
  setField("payments_text", (product?.payments || ["Cartão em até 18x", "Pix", "Dinheiro"]).join("\n"));
  setField("colors_text", (product?.colors || ["Consulte cores"]).join("\n"));
  setField("commercial_notes", product?.commercial_notes || "");
  setField("image_alt", product?.image_alt || "");
  setField("differentiators_title", product?.differentiators_title || "Por que escolher");
  renderSpecifications(product?.specifications || []);
  renderTextList("highlight", product?.highlights || []);
  renderTextList("differential", product?.differentiators || []);
  renderImages();
  $("#product-editor-title").textContent = product ? `Editar ${product.name}` : "Novo produto";
  $("#product-form-message").textContent = "";
  $("#product-images-input").value = "";
  switchProductTab("main");
  productEditor.hidden = false;
  productEditor.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function discardNewUploads() {
  const paths = [...state.newUploads];
  const outcomes = await Promise.allSettled(paths.map((storagePath) =>
    api("/api/admin?resource=images", { method: "POST", body: { action: "delete", storagePath } })
  ));
  outcomes.forEach((result, index) => {
    if (result.status === "fulfilled") state.newUploads.delete(paths[index]);
  });
  const failed = outcomes.some((result) => result.status === "rejected");
  if (failed) showToast("Algumas imagens temporárias não puderam ser removidas.", true);
  return !failed;
}

async function closeProductEditor() {
  if (!await discardNewUploads()) return;
  state.images = [];
  productEditor.hidden = true;
  productForm.elements.slug.dataset.userEdited = "false";
}

async function openProductEditor(product = null) {
  if (state.newUploads.size && !await discardNewUploads()) return;
  resetProductEditor(product);
}

function buildProductPayload() {
  const fields = Object.fromEntries(new FormData(productForm).entries());
  const specifications = $$("#specification-list .admin-repeat-row").map((row) => ({
    name: $("[data-field='name']", row).value.trim(),
    value: $("[data-field='value']", row).value.trim()
  })).filter((item) => item.name && item.value);
  const readTextList = (type) => $$("#" + type + "-list .admin-repeat-row")
    .map((row) => $("[data-field='value']", row).value.trim()).filter(Boolean);
  const images = state.images.map((image, index) => ({
    source_url: image.source_url || null,
    storage_path: image.storage_path || null,
    alt: image.alt || fields.image_alt || "",
    sort_order: index,
    is_primary: image.is_primary
  }));
  return {
    ...(state.productId ? { id: state.productId } : {}),
    name: fields.name,
    slug: fields.slug,
    category: fields.category,
    model: fields.model,
    power: fields.power,
    condition: fields.condition,
    classification: fields.classification,
    short_description: fields.short_description,
    description: fields.description,
    is_available: productForm.elements.is_available.checked,
    is_active: productForm.elements.is_active.checked,
    is_featured: productForm.elements.is_featured.checked,
    sale_price: fields.sale_price,
    show_price: productForm.elements.show_price.checked,
    price_text: fields.price_text,
    payments: lines(fields.payments_text),
    installments_max: Number(fields.installments_max),
    commercial_notes: fields.commercial_notes,
    whatsapp_url: fields.whatsapp_url,
    colors: lines(fields.colors_text),
    specifications,
    highlights: readTextList("highlight"),
    differentiators_title: fields.differentiators_title,
    differentiators: readTextList("differential"),
    catalog_payment_text: fields.catalog_payment_text,
    image_alt: fields.image_alt,
    sort_order: Number(fields.sort_order),
    images
  };
}

async function uploadSelectedImages(files) {
  const slug = productForm.elements.slug.value.trim() || slugify(`${productForm.elements.name.value}-${productForm.elements.power.value}`);
  if (!slug) throw new Error("Informe o nome e o slug do produto antes de enviar imagens.");
  const input = $("#product-images-input");
  for (const file of files) {
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      throw new Error("Formato não permitido. Use JPG, PNG, WebP ou AVIF.");
    }
    if (file.size > 5 * 1024 * 1024) throw new Error("Cada imagem deve ter no máximo 5 MB.");
    const signed = await api("/api/admin?resource=images", {
      method: "POST",
      body: { action: "sign", slug, contentType: file.type }
    });
    const response = await fetch(signed.signedUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type, "x-upsert": "false" },
      body: file
    });
    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || "Não foi possível enviar a imagem.");
    }
    const image = {
      source_url: null,
      storage_path: signed.storagePath,
      url: signed.publicUrl,
      alt: productForm.elements.image_alt.value || file.name,
      is_primary: state.images.length === 0
    };
    state.images.push(image);
    state.newUploads.add(image.storage_path);
    renderImages();
  }
  input.value = "";
}

async function saveProduct(event) {
  event.preventDefault();
  const button = $("#save-product-button");
  setBusy(button, true, "Salvando...");
  setFormMessage($("#product-form-message"), "");
  try {
    const wasEditing = Boolean(state.productId);
    const payload = buildProductPayload();
    const path = `/api/admin?resource=products${state.productId ? `&id=${encodeURIComponent(state.productId)}` : ""}`;
    const result = await api(path, { method: state.productId ? "PUT" : "POST", body: payload });
    state.newUploads.clear();
    state.images = [];
    productEditor.hidden = true;
    state.productId = null;
    let message = result?.warning;
    let isError = Boolean(result?.warning);
    try {
      await loadData();
    } catch (error) {
      message = `Produto salvo, mas a lista não foi atualizada: ${error.message}`;
      isError = true;
    }
    showToast(message || (wasEditing ? "Produto atualizado." : "Produto cadastrado."), isError);
  } catch (error) {
    setFormMessage($("#product-form-message"), error.message);
  } finally {
    setBusy(button, false, "Salvar produto");
  }
}

function fillReviewEditor(review = null) {
  reviewEditor.reset();
  state.reviewId = review?.id || null;
  reviewEditor.elements.customer_name.value = review?.customer_name || "";
  reviewEditor.elements.rating.value = review?.rating || "5";
  reviewEditor.elements.comment.value = review?.comment || "";
  reviewEditor.elements.review_date.value = review?.review_date || "";
  reviewEditor.elements.is_active.checked = review?.is_active ?? true;
  $("#review-editor-title").textContent = review ? `Editar avaliação de ${review.customer_name}` : "Nova avaliação";
  $("#review-form-message").textContent = "";
  reviewEditor.hidden = false;
  reviewEditor.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function saveReview(event) {
  event.preventDefault();
  const button = $("#save-review-button");
  setBusy(button, true, "Salvando...");
  const data = Object.fromEntries(new FormData(reviewEditor).entries());
  const payload = {
    customer_name: data.customer_name,
    comment: data.comment,
    rating: Number(data.rating),
    review_date: data.review_date,
    is_active: reviewEditor.elements.is_active.checked
  };
  try {
    const wasEditing = Boolean(state.reviewId);
    await api(`/api/admin?resource=reviews${state.reviewId ? `&id=${encodeURIComponent(state.reviewId)}` : ""}`, {
      method: state.reviewId ? "PUT" : "POST",
      body: payload
    });
    reviewEditor.hidden = true;
    state.reviewId = null;
    try {
      await loadData();
    } catch (error) {
      showToast(`Avaliação salva, mas a lista não foi atualizada: ${error.message}`, true);
      return;
    }
    showToast(wasEditing ? "Avaliação atualizada." : "Avaliação cadastrada.");
  } catch (error) {
    setFormMessage($("#review-form-message"), error.message);
  } finally {
    setBusy(button, false, "Salvar avaliação");
  }
}

function fillSettingsForm() {
  const form = $("#settings-form");
  $("#admin-store-name").textContent = state.settings.store_name || "RX MOBILIDADE ELÉTRICA";
  for (const [key, value] of Object.entries(state.settings)) {
    if (form.elements.namedItem(key)) form.elements.namedItem(key).value = value ?? "";
  }
  if (!form.elements.installments_max.value) form.elements.installments_max.value = "18";
}

async function saveSettings(event) {
  event.preventDefault();
  const button = $("#save-settings-button");
  setBusy(button, true, "Salvando...");
  const form = $("#settings-form");
  try {
    const settings = {
      store_name: form.elements.store_name.value,
      whatsapp_url: form.elements.whatsapp_url.value,
      catalog_payment_text: form.elements.catalog_payment_text.value,
      installments_max: Number(form.elements.installments_max.value)
    };
    const result = await api("/api/admin?resource=settings", { method: "PUT", body: { settings } });
    state.settings = Object.fromEntries((result.settings || []).map((setting) => [setting.key, setting.value]));
    $("#admin-store-name").textContent = state.settings.store_name || "RX MOBILIDADE ELÉTRICA";
    setFormMessage($("#settings-form-message"), "Configurações salvas.", false);
    showToast("Configurações atualizadas.");
  } catch (error) {
    setFormMessage($("#settings-form-message"), error.message);
  } finally {
    setBusy(button, false, "Salvar configurações");
  }
}

async function deleteProduct(id) {
  const product = state.products.find((item) => item.id === id);
  if (!product || !window.confirm(`Excluir "${product.name}" permanentemente? Esta ação não pode ser desfeita.`)) return;
  try {
    const result = await api(`/api/admin?resource=products&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    try {
      await loadData();
    } catch (error) {
      showToast(`Produto excluído, mas a lista não foi atualizada: ${error.message}`, true);
      return;
    }
    showToast(result?.warning || "Produto excluído.", Boolean(result?.warning));
  } catch (error) {
    showToast(error.message, true);
  }
}

async function deleteReview(id) {
  const review = state.reviews.find((item) => item.id === id);
  if (!review || !window.confirm(`Excluir a avaliação de "${review.customer_name}"?`)) return;
  try {
    await api(`/api/admin?resource=reviews&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    try {
      await loadData();
    } catch (error) {
      showToast(`Avaliação excluída, mas a lista não foi atualizada: ${error.message}`, true);
      return;
    }
    showToast("Avaliação excluída.");
  } catch (error) {
    showToast(error.message, true);
  }
}

async function toggleReview(id) {
  const review = state.reviews.find((item) => item.id === id);
  if (!review) return;
  try {
    await api(`/api/admin?resource=reviews&id=${encodeURIComponent(id)}`, {
      method: "PUT",
      body: { ...review, is_active: !review.is_active }
    });
    try {
      await loadData();
    } catch (error) {
      showToast(`Avaliação atualizada, mas a lista não foi recarregada: ${error.message}`, true);
      return;
    }
    showToast(review.is_active ? "Avaliação desativada." : "Avaliação ativada.");
  } catch (error) {
    showToast(error.message, true);
  }
}

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("button[type='submit']", event.currentTarget);
  const message = $("#login-message");
  setBusy(button, true, "Verificando...");
  message.textContent = "";
  try {
    const credentials = Object.fromEntries(new FormData(event.currentTarget).entries());
    const session = await api("/api/admin?action=login", { method: "POST", body: credentials });
    event.currentTarget.reset();
    await showApp(session.email);
  } catch (error) {
    setFormMessage(message, error.message);
  } finally {
    setBusy(button, false, "Entrar no painel ↗");
  }
});

$("#logout-button").addEventListener("click", async () => {
  try {
    await api("/api/admin?action=logout", { method: "POST", body: {} });
  } catch (error) {
    showToast(error.message, true);
  }
  appView.hidden = true;
  loginView.hidden = false;
  state.email = "";
});

$$(".admin-navigation [data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
$$("[data-open-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.openView)));
$("#product-search").addEventListener("input", renderProductRows);
$("#product-category-filter").addEventListener("change", renderProductRows);
$("#product-status-filter").addEventListener("change", renderProductRows);
$("#review-search").addEventListener("input", renderReviews);
$("#review-status-filter").addEventListener("change", renderReviews);
$("#new-product-button").addEventListener("click", () => openProductEditor());
$("#close-product-editor").addEventListener("click", closeProductEditor);
$("#cancel-product-editor").addEventListener("click", closeProductEditor);
$("#new-review-button").addEventListener("click", () => fillReviewEditor());
$("#close-review-editor").addEventListener("click", () => { reviewEditor.hidden = true; });
$("#cancel-review-editor").addEventListener("click", () => { reviewEditor.hidden = true; });
productForm.addEventListener("submit", saveProduct);
reviewEditor.addEventListener("submit", saveReview);
$("#settings-form").addEventListener("submit", saveSettings);

$$("[data-product-tab]").forEach((button) => button.addEventListener("click", () => switchProductTab(button.dataset.productTab)));

$("#product-form").elements.name.addEventListener("input", () => {
  if (productForm.elements.slug.dataset.userEdited !== "true") {
    productForm.elements.slug.value = slugify(`${productForm.elements.name.value}-${productForm.elements.power.value}`);
  }
});
productForm.elements.power.addEventListener("input", () => {
  if (productForm.elements.slug.dataset.userEdited !== "true") {
    productForm.elements.slug.value = slugify(`${productForm.elements.name.value}-${productForm.elements.power.value}`);
  }
});
productForm.elements.slug.addEventListener("input", () => { productForm.elements.slug.dataset.userEdited = "true"; });

$("#add-specification").addEventListener("click", () => addRepeatRow("specification"));
$("#add-highlight").addEventListener("click", () => addRepeatRow("highlight"));
$("#add-differential").addEventListener("click", () => addRepeatRow("differential"));
["specification-list", "highlight-list", "differential-list"].forEach((id) => {
  $(`#${id}`).addEventListener("click", (event) => {
    const button = event.target.closest("[data-list-action]");
    if (!button) return;
    const row = button.closest(".admin-repeat-row");
    const container = row.parentElement;
    if (button.dataset.listAction === "remove") row.remove();
    if (button.dataset.listAction === "up" && row.previousElementSibling) container.insertBefore(row, row.previousElementSibling);
    if (button.dataset.listAction === "down" && row.nextElementSibling) container.insertBefore(row.nextElementSibling, row);
  });
});

$("#product-image-gallery").addEventListener("change", (event) => {
  if (event.target.name !== "primary-image") return;
  state.images.forEach((image, index) => { image.is_primary = index === Number(event.target.value); });
  renderImages();
});
$("#product-image-gallery").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-image-action]");
  if (!button) return;
  const index = Number(button.dataset.index);
  const action = button.dataset.imageAction;
  if (action === "remove") {
    const [removed] = state.images.splice(index, 1);
    if (removed?.storage_path && state.newUploads.has(removed.storage_path)) {
      try {
        await api("/api/admin?resource=images", { method: "POST", body: { action: "delete", storagePath: removed.storage_path } });
        state.newUploads.delete(removed.storage_path);
      } catch (error) {
        showToast(error.message, true);
      }
    }
    if (removed?.is_primary && state.images.length) state.images[0].is_primary = true;
  } else if (action === "up" && index > 0) {
    [state.images[index - 1], state.images[index]] = [state.images[index], state.images[index - 1]];
  } else if (action === "down" && index < state.images.length - 1) {
    [state.images[index + 1], state.images[index]] = [state.images[index], state.images[index + 1]];
  }
  renderImages();
});
$("#product-images-input").addEventListener("change", async (event) => {
  const button = $("#save-product-button");
  setBusy(button, true, "Enviando imagens...");
  try {
    await uploadSelectedImages([...event.target.files]);
  } catch (error) {
    setFormMessage($("#product-form-message"), error.message);
  } finally {
    event.target.value = "";
    setBusy(button, false, "Salvar produto");
  }
});

$("#products-table-body").addEventListener("click", (event) => {
  const button = event.target.closest("[data-product-action]");
  if (!button) return;
  const product = state.products.find((item) => item.id === button.dataset.id);
  if (button.dataset.productAction === "edit" && product) openProductEditor(product);
  if (button.dataset.productAction === "delete") deleteProduct(button.dataset.id);
});
$("#review-list").addEventListener("click", (event) => {
  const button = event.target.closest("[data-review-action]");
  if (!button) return;
  if (button.dataset.reviewAction === "delete") deleteReview(button.dataset.id);
  if (button.dataset.reviewAction === "toggle") toggleReview(button.dataset.id);
  if (button.dataset.reviewAction === "edit") {
    const review = state.reviews.find((item) => item.id === button.dataset.id);
    if (review) fillReviewEditor(review);
  }
});

api("/api/admin?action=session")
  .then((session) => showApp(session.email))
  .catch((error) => {
    if (!error.message.includes("Sessão") && !error.message.includes("expirada")) {
      setFormMessage($("#login-message"), error.message);
    }
  });
