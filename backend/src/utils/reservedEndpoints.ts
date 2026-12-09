// Reserved backend API and standard web/protocol paths that cannot be used as custom aliases
const RESERVED_ENDPOINTS = new Set([
  'api',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  '.well-known',
]);

export const isReservedEndpoint = (alias: string): boolean => {
  return RESERVED_ENDPOINTS.has(alias.toLowerCase());
};
