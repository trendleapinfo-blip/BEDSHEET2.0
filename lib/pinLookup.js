/**
 * PIN code city/state lookup.
 *
 * Uses the India Post public API: https://api.postalpincode.in/pincode/{pin}
 * No API key required. Falls back gracefully if unavailable.
 *
 * Returns { city, state, district } or null on failure.
 * Never throws — always returns null on network or parse failure.
 */
export async function lookupPin(pincode) {
  if (!pincode || !/^[1-9]\d{5}$/.test(String(pincode))) return null;
  try {
    const res = await fetch(
      `https://api.postalpincode.in/pincode/${pincode}`,
      { next: { revalidate: 86400 } } // cache for 24h in Next.js
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data[0]?.Status !== "Success") return null;
    const post = data[0]?.PostOffice?.[0];
    if (!post) return null;
    return {
      city: post.District || post.Division || "",
      district: post.District || "",
      state: post.State || "",
    };
  } catch {
    return null;
  }
}
