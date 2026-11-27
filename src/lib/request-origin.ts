export function getPublicOrigin(req: Request): string {
  const url = new URL(req.url);
  const forwardedHost = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const forwardedProto = req.headers.get("x-forwarded-proto");

  if (forwardedHost) {
    const cleanHost = forwardedHost.split(",")[0].trim();
    const isLocal =
      cleanHost.startsWith("localhost") ||
      cleanHost.startsWith("127.0.0.1") ||
      cleanHost.startsWith("192.168.");
    const proto =
      forwardedProto?.split(",")[0].trim() || (isLocal ? "http" : "https");
    return `${proto}://${cleanHost}`;
  }

  return url.origin;
}
