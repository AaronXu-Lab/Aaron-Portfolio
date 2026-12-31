import test from "node:test";
import assert from "node:assert/strict";
import worker from "../workers/portfolio/handler.mjs";

const origin = "https://www.xuweinan.com";
const endpoint = origin + "/api/quickread/";
const article = "https://medium.com/design-bootcamp/the-four-pillars-of-ux-research-rigor-58db2365087a";
const post = (url, source = origin) => worker.fetch(new Request(endpoint + "qr-article", {
  method: "POST", headers: { origin: source, "Content-Type": "application/json" },
  body: JSON.stringify({ url }),
}));
const image = (id) => worker.fetch(new Request(endpoint + "qr-image/" + id, {
  headers: { "Sec-Fetch-Site": "same-origin" },
}));

test("QuickRead rejects foreign origins, invalid targets and oversized requests", async () => {
  assert.equal((await post(article, "https://example.org")).status, 403);
  for (const url of ["https://medium.com.example.org/path", "https://user@medium.com/path", "http://medium.com/path"])
    assert.equal((await post(url)).status, 400);
  assert.equal((await post("a".repeat(8192))).status, 413);
  assert.equal((await image("a..b")).status, 404);
});

test("QuickRead isolates HTML, rejects redirects, oversized content and active images", async (t) => {
  const upstream = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://freedium-mirror.cfd/" + article);
    assert.equal(options.redirect, "manual");
    return new Response("<article>Test</article>", { headers: { "Content-Type": "text/html" } });
  });
  const response = await post(article);
  assert.match(response.headers.get("Content-Type"), /^application\/json/);
  assert.deepEqual(await response.json(), { html: "<article>Test</article>" });
  upstream.mock.mockImplementation(async () => Response.redirect("https://example.org"));
  assert.equal((await post(article)).status, 502);
  upstream.mock.mockImplementation(async () => new Response("<svg/>", { headers: { "Content-Type": "image/svg+xml" } }));
  assert.equal((await image("test.svg")).status, 502);
  upstream.mock.mockImplementation(async () => new Response(new Uint8Array(6291457), { headers: { "Content-Type": "image/png" } }));
  assert.equal((await image("test.png")).status, 413);
});
