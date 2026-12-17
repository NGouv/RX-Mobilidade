import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import googleReviewsHandler from "../api/reviews.js";

const reviewScript = await readFile(new URL("../reviews.js", import.meta.url), "utf8");
const homeHtml = await readFile(new URL("../index.html", import.meta.url), "utf8");

function makeElement() {
  let text = "";
  const attributes = {};
  return {
    innerHTML: "",
    hidden: false,
    textContent: "",
    attributes,
    setAttribute(name, value) {
      attributes[name] = value;
    }
  };
}

async function runReviewScript(fetchResult) {
  const nodes = {
    "#reviews-track": makeElement(),
    "#google-rating": makeElement(),
    "#reviews-count": makeElement(),
    "#reviews-status": makeElement()
  };
  const errors = [];
  runInNewContext(reviewScript, {
    document: {
      querySelector: (selector) => nodes[selector],
      createElement: () => {
        let text = "";
        return {
          set textContent(value) {
            text = String(value);
          },
          get innerHTML() {
            return text.replace(/[&<>"']/g, (character) => ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;"
            })[character]);
          }
        };
      }
    },
    fetch: () => fetchResult instanceof Error
      ? Promise.reject(fetchResult)
      : Promise.resolve(fetchResult),
    console: { error: (...args) => errors.push(args) }
  });
  await new Promise((resolve) => setImmediate(resolve));
  return { nodes, errors };
}

function jsonResponse(body, ok = true) {
  return { ok, json: async () => body };
}

test("reviews average and count include only complete integer ratings", async () => {
  const { nodes } = await runReviewScript(jsonResponse({
    reviews: [
      { name: "<Cliente>", text: "Ótimo atendimento", rating: 5 },
      { name: "Outra pessoa", text: "Muito bom", rating: 3 },
      { name: "Nota incompleta", text: "Sem nota", rating: null },
      { name: "Nota fracionada", text: "Inválida", rating: 4.5 },
      { name: "Texto vazio", text: " ", rating: 5 }
    ]
  }));

  assert.equal(nodes["#google-rating"].textContent, "4,0 ★★★★☆");
  assert.equal(nodes["#reviews-count"].textContent, "2 avaliações nesta lista");
  assert.equal(nodes["#reviews-track"].innerHTML.match(/class="review-card"/g).length, 4);
  assert.match(nodes["#reviews-track"].innerHTML, /&lt;Cliente&gt;/);
  assert.equal(nodes["#reviews-track"].attributes["aria-busy"], "false");
  assert.equal(nodes["#reviews-status"].hidden, true);
});

test("homepage starts with a loading state instead of static review totals", () => {
  assert.match(homeHtml, /id="google-rating" aria-live="polite">—<\/strong>/);
  assert.match(homeHtml, /id="reviews-count">Carregando avaliações\.\.\.<\/span>/);
  assert.doesNotMatch(homeHtml, /32 avaliações|5,0 ★★★★★/);
});

test("empty review results show an explicit empty state without fabricated values", async () => {
  const { nodes } = await runReviewScript(jsonResponse({ reviews: [] }));

  assert.equal(nodes["#google-rating"].textContent, "—");
  assert.equal(nodes["#reviews-count"].textContent, "Nenhuma avaliação publicada");
  assert.equal(nodes["#reviews-track"].innerHTML, "");
  assert.equal(nodes["#reviews-status"].textContent, "Nenhuma avaliação publicada.");
  assert.equal(nodes["#reviews-status"].hidden, false);
});

test("review API failures show an explicit error state", async () => {
  const { nodes } = await runReviewScript(new Error("network unavailable"));

  assert.equal(nodes["#google-rating"].textContent, "—");
  assert.equal(nodes["#reviews-count"].textContent, "Avaliações indisponíveis");
  assert.equal(nodes["#reviews-status"].textContent, "Não foi possível carregar as avaliações no momento.");
  assert.equal(nodes["#reviews-status"].hidden, false);
});

test("Google Places endpoint only accepts GET and hides missing configuration details", async () => {
  const originalKey = process.env.GOOGLE_PLACES_API_KEY;
  const originalPlace = process.env.GOOGLE_PLACE_ID;
  delete process.env.GOOGLE_PLACES_API_KEY;
  delete process.env.GOOGLE_PLACE_ID;

  try {
    const postResponse = makeElement();
    postResponse.status = function status(code) {
      this.statusCode = code;
      return this;
    };
    postResponse.json = function json(body) {
      this.body = body;
      return this;
    };
    await googleReviewsHandler({ method: "POST" }, postResponse);
    assert.equal(postResponse.statusCode, 405);

    const getResponse = makeElement();
    getResponse.status = postResponse.status;
    getResponse.json = postResponse.json;
    await googleReviewsHandler({ method: "GET" }, getResponse);
    assert.equal(getResponse.statusCode, 503);
    assert.deepEqual(getResponse.body, {
      error: "As avaliações externas estão temporariamente indisponíveis."
    });
  } finally {
    if (originalKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY;
    else process.env.GOOGLE_PLACES_API_KEY = originalKey;
    if (originalPlace === undefined) delete process.env.GOOGLE_PLACE_ID;
    else process.env.GOOGLE_PLACE_ID = originalPlace;
  }
});
