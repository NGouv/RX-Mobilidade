import assert from "node:assert/strict";
import test from "node:test";
import { HttpError, requireAdmin, requireSameOrigin } from "../lib/server/supabase.mjs";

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
      (error) => error instanceof HttpError && error.status === 403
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

test("admin mutations reject cross-origin requests", () => {
  assert.throws(
    () => requireSameOrigin({ headers: { origin: "https://attacker.example", host: "rx.example" } }),
    (error) => error instanceof HttpError && error.status === 403
  );
  assert.doesNotThrow(() => requireSameOrigin({
    headers: { origin: "https://rx.example", host: "rx.example" }
  }));
});
