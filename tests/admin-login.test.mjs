import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

test("login form resets after async authentication when currentTarget expires", async () => {
  const [script, html] = await Promise.all([
    readFile(new URL("../admin/admin.js", import.meta.url), "utf8"),
    readFile(new URL("../admin/index.html", import.meta.url), "utf8")
  ]);
  const listenerSource = script.match(
    /\$\("#login-form"\)\.addEventListener\("submit",\s*(async\s*\(event\)\s*=>\s*\{[\s\S]*?\n\})\);/
  );
  assert.ok(listenerSource, "login form submit handler should exist");
  assert.match(html, /<form[^>]*id="login-form"/);

  let submitHandler;
  let wasReset = false;
  let openedEmail = "";
  let formError = "";
  const form = { reset() { wasReset = true; } };
  const button = { dataset: {}, textContent: "Entrar", disabled: false };
  const message = { textContent: "", style: {} };
  const selectors = (selector, context) => {
    if (selector === "#login-form") {
      return { addEventListener: (_type, handler) => { submitHandler = handler; } };
    }
    if (selector === "button[type='submit']" && context === form) return button;
    if (selector === "#login-message") return message;
    throw new Error(`Unexpected selector: ${selector}`);
  };
  class MockFormData {
    constructor(target) {
      assert.equal(target, form);
    }
    entries() {
      return [["email", "admin@example.test"], ["password", "test-only"]];
    }
  }

  submitHandler = runInNewContext(`(${listenerSource[1]})`, {
    $: selectors,
    FormData: MockFormData,
    api: async (path, options) => {
      assert.equal(path, "/api/admin?action=login");
      assert.equal(options.method, "POST");
      return { email: "admin@example.test" };
    },
    setBusy: () => {},
    setFormMessage: (_element, text) => { formError = text; },
    showApp: async (email) => { openedEmail = email; }
  });

  let currentTargetAvailable = true;
  const event = {
    preventDefault() {},
    get currentTarget() {
      return currentTargetAvailable ? form : null;
    }
  };
  const pendingLogin = submitHandler(event);
  currentTargetAvailable = false;
  await pendingLogin;

  assert.equal(wasReset, true);
  assert.equal(openedEmail, "admin@example.test");
  assert.equal(formError, "");
});
