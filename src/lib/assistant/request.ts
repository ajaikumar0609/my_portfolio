/** True when a browser sent this request from a page on this site. */
export function sameSite(request: Request): boolean {
  const origin = request.headers.get('origin')
  return !!origin && URL.parse(origin)?.host === request.headers.get('host')
}
