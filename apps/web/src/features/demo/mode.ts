// Enter and exit via document navigation so the router, cache and API client
// always belong to the same workspace, even with a signed-in tab open.
export const isDemo =
  typeof window !== "undefined" &&
  /^\/demo(?:\/|$)/.test(window.location.pathname);
