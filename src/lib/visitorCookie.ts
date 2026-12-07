/**
 * Anonymous visitor id cookie, shared by the visitor-tracking and chat routes.
 * Lives here rather than in a route file: Next.js only allows route handlers
 * and route config (runtime, dynamic, …) to be exported from route.ts files,
 * and fails the production build's type check otherwise.
 */
export const VISITOR_ID_COOKIE = 'ptn_visitor_id';
