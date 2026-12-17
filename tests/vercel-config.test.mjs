import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
const ignored = await readFile(new URL("../.vercelignore", import.meta.url), "utf8");

test("Vercel blocks internal files before filesystem routing without excluding function imports", () => {
  const protectedRoots = ["supabase", "scripts", "tests", "lib"];
  const internalRoute = config.routes.find((route) => route.status === 404);

  assert.ok(internalRoute);
  assert.deepEqual(internalRoute.src.match(/supabase|scripts|tests|lib/g), protectedRoots);
  const protectedPathPattern = new RegExp(internalRoute.src);
  for (const path of [
    "/supabase/legacy-seed.json",
    "/scripts/import-legacy-data.mjs",
    "/tests/admin-auth.test.mjs",
    "/lib/server/supabase.mjs"
  ]) {
    assert.equal(protectedPathPattern.test(path), true);
  }
  assert.equal(protectedPathPattern.test("/library/public.js"), false);
  assert.equal(config.rewrites.some((rewrite) => rewrite.source === "/admin"), true);
  assert.match(ignored, /supabase\//);
  assert.match(ignored, /scripts\//);
  assert.match(ignored, /tests\//);
  assert.doesNotMatch(ignored, /lib\//);
});

test("Vercel applies security headers to all routes", () => {
  const globalHeaders = config.headers.find((entry) => entry.source === "/(.*)")?.headers || [];
  const headerValues = Object.fromEntries(globalHeaders.map(({ key, value }) => [key, value]));

  assert.match(headerValues["Content-Security-Policy"], /script-src 'self'/);
  assert.match(headerValues["Content-Security-Policy"], /connect-src 'self' https:\/\/\*\.supabase\.co/);
  assert.match(headerValues["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.equal(headerValues["X-Content-Type-Options"], "nosniff");
  assert.equal(headerValues["X-Frame-Options"], "DENY");
  assert.equal(headerValues["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.match(headerValues["Strict-Transport-Security"], /max-age=31536000/);
});
