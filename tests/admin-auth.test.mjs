import assert from "node:assert/strict";
import test from "node:test";
import adminHandler from "../api/admin.js";
import { assertAdminAccount, HttpError, requireAdmin, requireSameOrigin } from "../lib/server/supabase.mjs";

test("login logs only sanitized Supabase Auth error details", async () => {
  const previousFetch = globalThis.fetch;
  const previousWarn = console.warn;
  const previousEnv = {
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
    diagnostics: process.env.RX_ADMIN_AUTH_DIAGNOSTICS
  };
  const warnings = [];
  process.env.SUPABASE_URL = "https://test-project.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  process.env.RX_ADMIN_AUTH_DIAGNOSTICS = "true";
  console.warn = (...args) => warnings.push(args);
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://test-project.supabase.co/auth/v1/token?grant_type=password");
    assert.equal(options.headers.apikey, "test-anon-key");
    return new Response(JSON.stringify({
      code: "invalid_credentials",
      error: "invalid_grant",
      error_description: "Sensitive upstream text"
    }), { status: 401 });
  };

  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  const request = {
    method: "POST",
    url: "/api/admin?action=login",
    headers: { host: "rx.example", origin: "https://rx.example" },
    body: { email: "private@example.com", password: "private-password" }
  };

  try {
    await adminHandler(request, response);
    assert.equal(response.statusCode, 401);
    assert.equal(response.body.error, "E-mail ou senha incorretos.");
    assert.deepEqual(response.body.diagnostic, {
      supabaseStatus: 401,
      code: "invalid_credentials"
    });
    assert.equal(warnings.length, 1);
    assert.deepEqual(warnings[0][1], response.body.diagnostic);
    assert.doesNotMatch(JSON.stringify(warnings), /private@example\.com|private-password|Sensitive upstream text/);
    assert.doesNotMatch(JSON.stringify(response.body), /private@example\.com|private-password|Sensitive upstream text/);

    delete process.env.RX_ADMIN_AUTH_DIAGNOSTICS;
    const defaultResponse = {
      statusCode: 200,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };
    await adminHandler(request, defaultResponse);
    assert.equal(defaultResponse.statusCode, 401);
    assert.equal(Object.prototype.hasOwnProperty.call(defaultResponse.body, "diagnostic"), false);
  } finally {
    globalThis.fetch = previousFetch;
    console.warn = previousWarn;
    if (previousEnv.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousEnv.url;
    if (previousEnv.anon === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = previousEnv.anon;
    if (previousEnv.service === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousEnv.service;
    if (previousEnv.diagnostics === undefined) delete process.env.RX_ADMIN_AUTH_DIAGNOSTICS;
    else process.env.RX_ADMIN_AUTH_DIAGNOSTICS = previousEnv.diagnostics;
  }
});

test("admin endpoints reject requests without a session cookie", async () => {
  await assert.rejects(
    requireAdmin({ headers: {} }),
    (error) => error instanceof HttpError && error.status === 401
  );
});

test("admin access requires a confirmed Supabase user with the admin app metadata role", async () => {
  const previousFetch = globalThis.fetch;
  const previousEnv = {
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY
  };
  process.env.SUPABASE_URL = "https://test-project.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role";
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(url, "https://test-project.supabase.co/auth/v1/user");
      assert.equal(options.headers.Authorization, "Bearer signed-session");
      return new Response(JSON.stringify({
        email: "owner@example.com",
        email_confirmed_at: "2026-01-01T00:00:00Z",
        app_metadata: { role: "admin" }
      }), { status: 200 });
    };
    const session = await requireAdmin({
      headers: { cookie: "rx_admin_session=signed-session" }
    });
    assert.equal(session.user.email, "owner@example.com");

    globalThis.fetch = async () => new Response(JSON.stringify({
      email: "user@example.com",
      email_confirmed_at: "2026-01-01T00:00:00Z",
      app_metadata: {}
    }), { status: 200 });
    await assert.rejects(
      requireAdmin({ headers: { cookie: "rx_admin_session=ordinary-user-token" } }),
      (error) => error instanceof HttpError
        && error.status === 403
        && error.message.includes("app_metadata.role = admin")
    );
  } finally {
    globalThis.fetch = previousFetch;
    if (previousEnv.url === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousEnv.url;
    if (previousEnv.anon === undefined) delete process.env.SUPABASE_ANON_KEY;
    else process.env.SUPABASE_ANON_KEY = previousEnv.anon;
    if (previousEnv.service === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousEnv.service;
  }
});

test("admin role must be in app_metadata and email must be confirmed", () => {
  assert.throws(
    () => assertAdminAccount({
      email_confirmed_at: "2026-01-01T00:00:00Z",
      user_metadata: { role: "admin" }
    }),
    (error) => error instanceof HttpError
      && error.status === 403
      && error.message.includes("app_metadata.role = admin")
  );
  assert.throws(
    () => assertAdminAccount({ app_metadata: { role: "admin" } }),
    (error) => error instanceof HttpError
      && error.status === 403
      && error.message.includes("Confirme o e-mail")
  );
  assert.doesNotThrow(() => assertAdminAccount({
    email_confirmed_at: "2026-01-01T00:00:00Z",
    app_metadata: { role: "admin" }
  }));
});

test("admin mutations reject cross-origin requests", () => {
  assert.throws(
    () => requireSameOrigin({ headers: { origin: "https://attacker.example", host: "rx.example" } }),
    (error) => error instanceof HttpError && error.status === 403
  );
  assert.doesNotThrow(() => requireSameOrigin({
    headers: { origin: "https://rx.example", host: "rx.example" }
  }));
});
