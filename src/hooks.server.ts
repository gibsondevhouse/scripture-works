import { sequence } from '@sveltejs/kit/hooks';
import { authHook, rateLimit, securityHeaders } from '#lib/server/handles.js';

// Security headers run first so they reach every response, including the rate limiter's 429s and
// the responses Better Auth returns without calling `resolve` (CC-001-03).
export const handle = sequence(securityHeaders, rateLimit, authHook);
