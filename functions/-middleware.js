// Cloudflare Pages Function — runs in front of your static site.
// Forwards the SEO pages to the QejaConnect backend (Render) so they are
// served from qejaconnect.co.ke itself; everything else is untouched.
const BACKEND = "https://qeja-backend-azkf.onrender.com";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const p = url.pathname;

  if (p.startsWith("/p/") || p.startsWith("/u/") || p === "/sitemap.xml") {
    const upstream = await fetch(BACKEND + p + url.search, {
      headers: { "user-agent": context.request.headers.get("user-agent") || "" },
      redirect: "manual", // pass slug redirects (301) through to the visitor
      cf: { cacheTtl: 60, cacheEverything: true },
    });
    return new Response(upstream.body, upstream);
  }

  return context.next();
}
