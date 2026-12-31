// Clean local product paths copied from Windows, including one stray quote.
// Keep existing CDN URLs, filename spelling and valid encoded paths intact.
export function productImagePath(value) {
  if (typeof value !== "string") return "";
  const text = value.trim().replace(/^["']|["']$/g, "").trim();
  if (/^https?:\/\//i.test(text)) return text;
  const local = text.replace(/\\/g, "/");
  const path = local
    .replace(/^[a-z]:\/(?:.*\/)?public\//i, "")
    .replace(/^(?:\.\/|\/)?(?:public\/)?/i, "");
  return /^products\/.+/i.test(path) ? "/" + path : text;
}

// Preserve existing product order inside each group. Use the configured
// collection order for upcoming designs so a new category cannot jump the queue.
function tier(p) {
  if (p.isComingSoon) return 2;
  return p.available === true ? 0 : 1;
}

export function compareAvailability(a, b) {
  const diff = tier(a) - tier(b);
  if (diff || !a.isComingSoon) return diff;
  return (a.collectionRank ?? 9999) - (b.collectionRank ?? 9999);
}
