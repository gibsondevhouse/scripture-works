// Pages render on the server so every response carries the security headers set in
// src/hooks.server.ts (PS-9). A prerendered file would be served before the hooks run.
export const prerender = false;
