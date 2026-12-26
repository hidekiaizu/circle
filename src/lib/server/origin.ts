/**
 * The origin the browser used to reach the app. Not `request.url`: Next builds
 * that from the address the server listens on, which differs from the public
 * one behind a reverse proxy, a tunnel, or on 127.0.0.1.
 */
export function publicOrigin(request: Request): string {
  return new URL(request.headers.get("origin") ?? request.url).origin;
}

/**
 * Whether a state-changing request came from one of our own pages. A browser
 * sets Origin and Host itself, and a cross-site page cannot add a forwarded
 * header without a preflight this app never approves.
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const { host, origin: normalized } = new URL(origin);
    if (normalized === new URL(request.url).origin) return true;
    const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
    return host === (forwarded || request.headers.get("host"))?.toLowerCase();
  } catch {
    return false;
  }
}
