/**
 * Cloudflare Worker for MoneyFlow.
 *
 * - `/api/*` is forwarded to the Spring Boot API (BACKEND_URL), so the browser
 *   only ever talks to this domain and no CORS rule is needed on the API.
 * - Every other path is served from the Angular build (static assets with
 *   single-page-application fallback, configured in wrangler.jsonc).
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return proxyToBackend(request, url, env);
    }

    return env.ASSETS.fetch(request);
  },
};

async function proxyToBackend(request, url, env) {
  const backendUrl = (env.BACKEND_URL ?? '').replace(/\/+$/, '');

  if (!backendUrl.startsWith('https://')) {
    return Response.json(
      { message: 'BACKEND_URL is not configured.' },
      { status: 500 },
    );
  }

  const targetUrl = new URL(url.pathname + url.search, backendUrl);

  const headers = new Headers(request.headers);
  // The API answers 403 to any Origin it does not list; a same-origin proxy
  // call is not a cross-origin request, so the browser's Origin is dropped.
  headers.delete('origin');
  headers.delete('host');

  const hasBody = !['GET', 'HEAD'].includes(request.method);

  try {
    return await fetch(targetUrl, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });
  } catch {
    return Response.json(
      { message: 'The API could not be reached. Please try again.' },
      { status: 502 },
    );
  }
}
