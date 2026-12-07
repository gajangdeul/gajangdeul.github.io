// Kept independent of the DOM so navigation and origin rules can be checked.
export function portfolioDestination(value, base) {
  if (typeof value !== 'string' || !value.trim()) return null;
  let url;
  let origin;
  try {
    url = new URL(value, base);
    origin = new URL(base).origin;
  } catch { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
  if (url.origin !== origin) return { kind: 'external', href: url.href };
  const match = url.pathname.match(/^\/portfolio\/([a-z0-9][a-z0-9-]*)(?:\/index\.html)?\/?$/);
  if (match) {
    url.searchParams.delete('cover');
    return { kind: 'case', slug: match[1], href: url.href };
  }
  if (['/', '/index.html', '/portfolio/', '/portfolio/index.html'].includes(url.pathname)) {
    if (url.searchParams.get('inquiry') === '1') return { kind: 'inquiry', href: url.href };
    return { kind: 'return', href: url.href, page: ['#explore', '#works', '#about'].includes(url.hash) ? url.hash.slice(1) : null };
  }
  return { kind: 'resource', href: url.href };
}

export function isPlainActivation(event) {
  return !event.defaultPrevented && (event.button === undefined || event.button === 0) &&
    !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function isActiveInquiryMessage(event, origin, frameWindow) {
  return Boolean(frameWindow && event.origin === origin && event.source === frameWindow &&
    event.data?.type === 'yours012:inquiry');
}
