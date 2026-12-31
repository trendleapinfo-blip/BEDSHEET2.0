/**
 * ClosetRush GST Calculator
 *
 * GST Model: EXCLUSIVE (GST is added ON TOP of the taxable amount)
 * Rate: 5% for home textiles (HSN 6302)
 * Supplier: ClosetRush, Uttar Pradesh (State Code 09)
 * GSTIN: 09AAMCC7044F1ZI
 *
 * Intra-state (buyer in Uttar Pradesh): CGST 2.5% + SGST 2.5%
 * Inter-state (buyer in any other state): IGST 5%
 *
 * All monetary values stored and computed in integer PAISE.
 * Two-decimal rupee formatting for display.
 *
 * IMPORTANT: Verify HSN code, GSTIN, state code and tax classification
 * before production deployment. This file uses only the details provided
 * by the business owner. Missing legal registration details are flagged below.
 *
 * MISSING DETAILS (required before production):
 *   - Registered legal business name (currently using trade name "ClosetRush")
 *   - Registered business address under GSTIN (currently using warehouse address)
 *   - Confirm HSN code 6302 applies to all product variants sold
 *   - Confirm state of supply rules for e-commerce (Section 10, IGST Act)
 */

export const GST_CONFIG = {
  gstin:         "09AAMCC7044F1ZI",
  supplierState: "Uttar Pradesh",
  supplierStateCode: "09",
  gstRatePercent: 5,         // 5% total GST
  cgstPercent:    2.5,       // for intra-state
  sgstPercent:    2.5,       // for intra-state
  igstPercent:    5,         // for inter-state
  hsnCode:        "6302",    // Cotton bed linen and similar
  currency:       "INR",
  businessName:   "ClosetRush",   // MISSING: registered legal name under GSTIN
  businessAddress: "Robertsganj, Sonbhadra, Uttar Pradesh - 231216", // MISSING: exact registered address
  businessEmail:  "contact@closetrush.in",
  businessPhone:  "",             // MISSING: registered phone
  businessWebsite: "https://closetrush.in",
  tagline:        "it's not my problem anymore",
};

/**
 * Normalise an Indian state name to a canonical form for comparison.
 * Returns lower-case string with common abbreviations resolved.
 */
function normaliseState(raw) {
  if (!raw || typeof raw !== "string") return "";
  const s = raw.trim().toLowerCase();
  const aliases = {
    "up": "uttar pradesh",
    "u.p.": "uttar pradesh",
    "u.p": "uttar pradesh",
    "uttarpradesh": "uttar pradesh",
  };
  return aliases[s] ?? s;
}

/**
 * Determine whether a supply is intra-state.
 * Returns true  → intra-state (CGST + SGST)
 * Returns false → inter-state (IGST)
 * Returns null  → buyer state unknown (treat as inter-state / IGST)
 *
 * @param {string|null} buyerState - State name from delivery address
 */
export function isIntraState(buyerState) {
  if (!buyerState) return null;
  const normalised = normaliseState(buyerState);
  if (!normalised) return null;
  return normalised === normaliseState(GST_CONFIG.supplierState);
}

/**
 * Calculate GST for a given taxable amount in PAISE.
 *
 * CGST/SGST rate labels are always displayed as exactly 2.5% each.
 * The paise amounts may differ by 1 paisa due to integer rounding
 * (floor/remainder split), but their sum always equals gstPaise exactly.
 *
 * Example for taxable = ₹499 (49900 paise):
 *   gstPaise = round(49900 × 5/100) = round(2495) = 2495
 *   cgstPaise = floor(2495/2) = 1247 → ₹12.47
 *   sgstPaise = 2495 − 1247 = 1248   → ₹12.48
 *   Total GST = ₹24.95 ✓  (1247+1248 = 2495 = gstPaise ✓)
 *
 * Both are displayed as "2.5%" on invoices/receipts regardless of the
 * individual paise amounts. The 1-paisa difference is a legal rounding
 * adjustment, not a rate change.
 *
 * @param {number} taxableAmountPaise - Integer paise, must be ≥ 0
 * @param {string|null} buyerState    - State name from delivery address.
 *                                      Pass null only when state is genuinely
 *                                      unknown; the caller is responsible for
 *                                      blocking checkout when state is missing.
 * @returns {{
 *   taxType:         "IGST" | "CGST_SGST",
 *   gstRatePercent:  5,
 *   cgstRatePercent: 2.5,  // display label — always 2.5 for CGST_SGST
 *   sgstRatePercent: 2.5,  // display label — always 2.5 for CGST_SGST
 *   igstRatePercent: 5,    // display label — always 5 for IGST
 *   gstPaise:        number,
 *   cgstPaise:       number,  // 0 for IGST
 *   sgstPaise:       number,  // 0 for IGST; cgstPaise+sgstPaise === gstPaise
 *   igstPaise:       number,  // 0 for CGST+SGST
 *   gstRupees:       number,
 *   cgstRupees:      number,
 *   sgstRupees:      number,
 *   igstRupees:      number,
 * }}
 */
export function calculateGstPaise(taxableAmountPaise, buyerState) {
  if (!Number.isInteger(taxableAmountPaise) || taxableAmountPaise < 0) {
    throw new Error(`calculateGstPaise: invalid taxableAmountPaise (${taxableAmountPaise})`);
  }

  // Total GST = round(taxable × 5%) in paise
  const gstPaise = Math.round(taxableAmountPaise * GST_CONFIG.gstRatePercent / 100);
  const intra = isIntraState(buyerState);

  if (intra === true) {
    // Intra-state: CGST 2.5% + SGST 2.5%
    // Deterministic paise split: floor for CGST, remainder for SGST.
    // cgstPaise + sgstPaise === gstPaise always.
    const cgstPaise = Math.floor(gstPaise / 2);
    const sgstPaise = gstPaise - cgstPaise;
    return {
      taxType:         "CGST_SGST",
      gstRatePercent:  GST_CONFIG.gstRatePercent,  // 5
      cgstRatePercent: GST_CONFIG.cgstPercent,      // 2.5 — display label
      sgstRatePercent: GST_CONFIG.sgstPercent,      // 2.5 — display label
      igstRatePercent: 0,
      gstPaise,
      cgstPaise,
      sgstPaise,
      igstPaise:       0,
      gstRupees:       gstPaise / 100,
      cgstRupees:      cgstPaise / 100,
      sgstRupees:      sgstPaise / 100,
      igstRupees:      0,
    };
  }

  // Inter-state (intra===false) or unknown state (intra===null): IGST 5%
  return {
    taxType:         "IGST",
    gstRatePercent:  GST_CONFIG.gstRatePercent,  // 5
    cgstRatePercent: 0,
    sgstRatePercent: 0,
    igstRatePercent: GST_CONFIG.igstPercent,      // 5 — display label
    gstPaise,
    cgstPaise:       0,
    sgstPaise:       0,
    igstPaise:       gstPaise,
    gstRupees:       gstPaise / 100,
    cgstRupees:      0,
    sgstRupees:      0,
    igstRupees:      gstPaise / 100,
  };
}

/**
 * Validate that a delivery state is present and recognisable.
 * Returns { valid: true } or { valid: false, error: string }.
 *
 * This is used by the checkout route to block payment when the
 * delivery state is missing — preventing silent IGST fallback.
 *
 * @param {string|null|undefined} stateInput
 */
export function validateDeliveryState(stateInput) {
  if (!stateInput || typeof stateInput !== "string" || !stateInput.trim()) {
    return { valid: false, error: "Delivery state is required to determine applicable GST." };
  }
  const normalised = normaliseState(stateInput.trim());
  if (normalised.length < 2) {
    return { valid: false, error: "Enter a valid Indian state name for the delivery address." };
  }
  return { valid: true, normalised };
}

/**
 * Compute the full GST-inclusive checkout breakdown.
 *
 * @param {object} params
 * @param {number} params.subtotalPaise     - Sum of all line item totals (integer paise)
 * @param {number} params.discountPaise     - Coupon / promo discount (integer paise, ≥ 0)
 * @param {number} params.shippingPaise     - Shipping charge (integer paise, ≥ 0)
 * @param {string|null} params.buyerState   - State name from delivery address
 * @returns {{
 *   subtotalPaise:      number,
 *   discountPaise:      number,
 *   taxableAmountPaise: number,
 *   shippingPaise:      number,
 *   taxType:            string,
 *   gstRatePercent:     number,
 *   gstPaise:           number,
 *   cgstPaise:          number,
 *   sgstPaise:          number,
 *   igstPaise:          number,
 *   totalPaise:         number,
 *   // rupee equivalents for storage
 *   subtotalRupees:       number,
 *   discountRupees:       number,
 *   taxableAmountRupees:  number,
 *   shippingRupees:       number,
 *   gstRupees:            number,
 *   cgstRupees:           number,
 *   sgstRupees:           number,
 *   igstRupees:           number,
 *   totalRupees:          number,
 * }}
 */
export function computeCheckoutBreakdown({
  subtotalPaise,
  discountPaise = 0,
  shippingPaise = 0,
  buyerState    = null,
}) {
  if (!Number.isInteger(subtotalPaise) || subtotalPaise < 0)
    throw new Error("computeCheckoutBreakdown: invalid subtotalPaise");
  if (!Number.isInteger(discountPaise) || discountPaise < 0)
    throw new Error("computeCheckoutBreakdown: invalid discountPaise");
  if (!Number.isInteger(shippingPaise) || shippingPaise < 0)
    throw new Error("computeCheckoutBreakdown: invalid shippingPaise");

  // Taxable amount = subtotal − discount (never negative)
  const taxableAmountPaise = Math.max(0, subtotalPaise - discountPaise);

  const gst = calculateGstPaise(taxableAmountPaise, buyerState);

  // Total = taxable amount + GST + shipping
  const totalPaise = Math.max(100, taxableAmountPaise + gst.gstPaise + shippingPaise);

  return {
    subtotalPaise,
    discountPaise,
    taxableAmountPaise,
    shippingPaise,
    ...gst,
    totalPaise,
    // Rupee equivalents (two decimal places via integer paise)
    subtotalRupees:      subtotalPaise / 100,
    discountRupees:      discountPaise / 100,
    taxableAmountRupees: taxableAmountPaise / 100,
    shippingRupees:      shippingPaise / 100,
    gstRupees:           gst.gstRupees,
    cgstRupees:          gst.cgstRupees,
    sgstRupees:          gst.sgstRupees,
    igstRupees:          gst.igstRupees,
    totalRupees:         totalPaise / 100,
  };
}

/**
 * Format rupees with two decimals — e.g. 24.95
 * @param {number} paise
 */
export function paiseToRupees(paise) {
  return Math.round(paise) / 100;
}

/**
 * Convert rupees to integer paise.
 * @param {number} rupees
 */
export function rupeesToPaise(rupees) {
  return Math.round(rupees * 100);
}

/**
 * Amount in words (Indian numbering, rupees only, for invoices).
 * Handles up to 99,99,99,999 rupees.
 */
export function amountInWords(rupees) {
  const n = Math.round(rupees);
  if (n === 0) return "Zero Rupees Only";

  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function twoDigit(n) {
    if (n < 20) return ones[n];
    return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");
  }
  function threeDigit(n) {
    if (n >= 100) return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " + twoDigit(n % 100) : "");
    return twoDigit(n);
  }

  let rem = n;
  let result = "";
  const crore = Math.floor(rem / 10000000); rem %= 10000000;
  const lakh  = Math.floor(rem / 100000);  rem %= 100000;
  const thous = Math.floor(rem / 1000);    rem %= 1000;
  const last   = rem;

  if (crore) result += threeDigit(crore) + " Crore ";
  if (lakh)  result += twoDigit(lakh) + " Lakh ";
  if (thous) result += twoDigit(thous) + " Thousand ";
  if (last)  result += threeDigit(last);
  return result.trim() + " Rupees Only";
}
