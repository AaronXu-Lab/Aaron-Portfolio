const headers = {
  "Cache-Control": "no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};
const fail = (status, error) => Response.json({ error }, { status, headers });

async function bounded(message, limit) {
  if (Number(message.headers.get("content-length")) > limit) {
    await message.body?.cancel();
    return null;
  }
  const parts = [];
  let size = 0;
  if (message.body) {
    for await (const chunk of message.body) {
      size += chunk.byteLength;
      if (size > limit) return null;
      parts.push(chunk);
    }
  }
  return new Blob(parts);
}

function article(raw) {
  if (typeof raw !== "string" || raw.length > 4096 || !URL.canParse(raw)) return;
  const u = new URL(raw);
  if (u.href !== raw || u.protocol !== "https:" || u.username || u.password ||
      u.port || u.hash || u.pathname === "/") return;
  if (/^(?:[a-z0-9-]+\.)*medium\.com$/.test(u.hostname) || u.hostname === "medium.link")
    return "https://freedium-mirror.cfd/" + raw;
}

export async function quickRead(request, url) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if ((origin && origin !== url.origin) || (site && site !== "same-origin") ||
      (!origin && !site && !request.headers.get("referer")?.startsWith(url.origin + "/")))
    return fail(403, "仅允许同源请求。");

  const image = url.pathname.match(/^\/api\/quickread\/qr-image\/([\w*.-]{4,190})$/);
  let target;
  if (image && !image[1].includes("..")) {
    if (request.method !== "GET") return fail(405, "请使用 GET。");
    target = "https://miro.medium.com/v2/resize:fit:1000/" + image[1];
  } else if (url.pathname === "/api/quickread/qr-article") {
    if (request.method !== "POST") return fail(405, "请使用 POST。");
    if (origin !== url.origin) return fail(403, "仅允许同源请求。");
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
      return fail(415, "请使用 JSON。");
    try {
      const body = await bounded(request, 8192);
      if (!body) return fail(413, "链接过长。");
      target = article(JSON.parse(await body.text()).url);
    } catch { return fail(400, "链接格式无效。"); }
    if (!target) return fail(400, "请使用 Medium 官方域名的 HTTPS 文章链接。");
  } else return fail(404, "接口不存在。");

  const signal = AbortSignal.timeout(20000);
  try {
    const response = await fetch(target, {
      redirect: "manual", signal, headers: { Accept: image ? "image/*" : "text/html" },
    });
    const mime = response.headers.get("content-type")?.split(";")[0];
    if (!response.ok || !(image ? /^image\/(jpeg|png|webp|gif|avif)$/.test(mime) : mime === "text/html")) {
      await response.body?.cancel();
      return fail(502, "来源没有返回可读内容（" + response.status + "）。");
    }
    const body = await bounded(response, 6 * 1024 * 1024);
    if (!body) return fail(413, "内容过大。");
    return image
      ? new Response(body, { headers: { ...headers, "Content-Type": mime } })
      : Response.json({ html: await body.text() }, { headers });
  } catch {
    return fail(signal.aborted ? 504 : 502, "读取失败，请稍后重试。");
  }
}
