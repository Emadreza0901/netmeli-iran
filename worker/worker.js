/*
 * Restricted HLS proxy for one authorized upstream origin.
 * Configure STREAM_ORIGIN (scheme + hostname) and STREAM_PATH (manifest path)
 * in the Cloudflare Worker dashboard.
 *
 * This is not an open proxy and must not be used to bypass authentication,
 * DRM, geo-restrictions, or provider access controls.
 */
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges"
};
const withCors = headers => ({ ...headers, ...cors });

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (incoming.pathname === "/") {
      return new Response("Netmeli Iran stream gateway is running.", {
        headers: withCors({ "Content-Type": "text/plain; charset=utf-8" })
      });
    }
    if (!["GET", "HEAD"].includes(request.method)) {
      return new Response("Method not allowed", { status: 405, headers: cors });
    }
    if (!env.STREAM_ORIGIN || !env.STREAM_PATH) {
      return new Response("STREAM_ORIGIN and STREAM_PATH must be configured.", { status: 503, headers: cors });
    }
    const origin = new URL(env.STREAM_ORIGIN);
    if (!["https:", "http:"].includes(origin.protocol) || origin.username || origin.password) {
      return new Response("Invalid upstream configuration.", { status: 500, headers: cors });
    }

    const prefix = "/hls/";
    if (!incoming.pathname.startsWith(prefix)) return new Response("Not found", { status: 404, headers: cors });
    const assetPath = incoming.pathname.slice(prefix.length);
    if (!assetPath || assetPath.split("/").some(part => part === "..")) {
      return new Response("Invalid path", { status: 400, headers: cors });
    }

    const manifestUrl = new URL(env.STREAM_PATH, origin);
    const target = assetPath === "index.m3u8"
      ? new URL(manifestUrl)
      : new URL(assetPath, manifestUrl);
    if (target.origin !== origin.origin) {
      return new Response("Upstream origin is not allowed", { status: 403, headers: cors });
    }
    if (incoming.search) target.search = incoming.search;

    const headers = new Headers();
    const range = request.headers.get("Range");
    if (range) headers.set("Range", range);
    const upstream = await fetch(target.toString(), { method: request.method, headers, redirect: "manual" });
    const responseHeaders = new Headers(upstream.headers);
    responseHeaders.set("Access-Control-Allow-Origin", "*");
    responseHeaders.set("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges");

    const contentType = responseHeaders.get("Content-Type") || "";
    if (contentType.includes("mpegurl") || target.pathname.endsWith(".m3u8")) {
      let manifest = await upstream.text();
      const base = new URL(".", target);
      manifest = manifest.split(/\r?\n/).map(line => {
        const trimmed = line.trim();
        const rewrite = uri => {
          const absolute = new URL(uri, base);
          if (absolute.origin !== origin.origin) return uri;
          return `${incoming.origin}${prefix}${absolute.pathname.replace(/^\//, "")}${absolute.search}`;
        };
        if (!trimmed) return line;
        if (trimmed.startsWith("#")) {
          return line.replace(/URI="([^"]+)"/g, (_m, uri) => `URI="${rewrite(uri)}"`);
        }
        return rewrite(trimmed);
      }).join("\n");
      responseHeaders.set("Content-Type", "application/vnd.apple.mpegurl");
      return new Response(manifest, { status: upstream.status, headers: withCors(Object.fromEntries(responseHeaders)) });
    }
    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers: withCors(Object.fromEntries(responseHeaders))
    });
  }
};
