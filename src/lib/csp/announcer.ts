// SvelteKit renders a hidden "announcer" that tells screen-reader users the new page title after
// each navigation. It is hidden with an inline style attribute, which `style-src 'self'` blocks,
// leaving the announcer visible on screen. The CSP allows that one attribute by its exact hash
// ('unsafe-hashes' permits only hashes listed, never arbitrary inline styles).
//
// If a SvelteKit upgrade changes the style, csp.spec.ts fails and prints the new hash.
export const ANNOUNCER_STYLE_HASH = 'sha256-S8qMpvofolR8Mpjy4kQvEm7m1q8clzU4dfDH0AmvZjo=';
