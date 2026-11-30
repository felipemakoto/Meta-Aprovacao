const supportedHosts = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
]);

export function pushEndpoint(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const supported = supportedHosts.has(url.hostname) || url.hostname.endsWith(".push.apple.com") ||
      url.hostname.endsWith(".notify.windows.com");
    return supported && url.protocol === "https:" && !url.port && !url.username && !url.password &&
      !url.hash && url.pathname.length > 1 && url.href === value ? value : null;
  } catch { return null; }
}

export function pushSubscription(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const input = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const endpoint = pushEndpoint(input.endpoint);
  const p256dh = input.keys?.p256dh, auth = input.keys?.auth;
  if (!endpoint || typeof p256dh !== "string" || typeof auth !== "string" ||
    !/^[A-Za-z0-9_-]{87}$/.test(p256dh) || !/^[A-Za-z0-9_-]{22}$/.test(auth)) return null;
  return { endpoint, keys: { p256dh, auth } };
}
