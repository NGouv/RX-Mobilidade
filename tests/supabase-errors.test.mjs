import assert from "node:assert/strict";
import test from "node:test";
import { getSupabaseConfig, supabaseRequest } from "../lib/server/supabase.mjs";

test("missing Supabase configuration does not reveal environment variable names", () => {
  const keys = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
  const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  keys.forEach((key) => delete process.env[key]);

  try {
    assert.throws(getSupabaseConfig, (error) => {
      assert.equal(error.status, 503);
      assert.equal(error.message, "O serviço está temporariamente indisponível.");
      return true;
    });
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("Supabase error bodies are not returned to API clients", async () => {
  const keys = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
  const originalEnv = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  const originalFetch = globalThis.fetch;
  const originalConsoleError = console.error;
  const logged = [];

  process.env.SUPABASE_URL = "https://project.supabase.co";
  process.env.SUPABASE_ANON_KEY = "test-anon-key";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
  globalThis.fetch = async () => ({
    ok: false,
    status: 400,
    text: async () => JSON.stringify({ message: "private schema and column details" })
  });
  console.error = (...args) => logged.push(args);

  try {
    await assert.rejects(
      supabaseRequest("/rest/v1/products", { serviceRole: false }),
      (error) => error.status === 400 && error.message === "Não foi possível concluir a operação."
    );
    assert.deepEqual(logged, [["RX Supabase request failed", { status: 400 }]]);
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalConsoleError;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
