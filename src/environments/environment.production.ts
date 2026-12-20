export const environment = {
  production: true,
  // Same-origin: the Cloudflare Worker (worker/index.js) forwards /api to the API.
  apiUrl: '/api',
} as const;
