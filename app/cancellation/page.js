import React from "react";
import Link from "next/link";
import Footer from "../components/Footer";

export const metadata = {
  title: "Cancellation & Refund Policy | ClosetRush",
  description: "Learn about subscription cancellations, pausing plans, security deposit returns, and refund guidelines.",
};

export default function CancellationPage() {
  return (
    <div className="min-h-screen bg-[#032026] text-[#FAF9F6] font-sans antialiased selection:bg-[#05D4B5] selection:text-white">
      {/* Navigation Header */}
      <header className="max-w-[1380px] mx-auto px-6 sm:px-12 py-8 flex items-center justify-between border-b border-white/05">
        <Link href="/" className="text-2xl font-serif font-bold text-[#05D4B5] tracking-[0.1em] uppercase">
          ClosetRush
        </Link>
        <Link href="/" className="text-2xs font-bold uppercase tracking-widest text-[#FAF9F6]/60 hover:text-white transition-colors border border-white/20 hover:border-white px-4 py-2 rounded-full">
          Back to Home
        </Link>
      </header>

      {/* Content Container */}
      <main className="max-w-4xl mx-auto px-6 sm:px-12 py-20 space-y-12">
        <div className="space-y-4">
          <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[#05D4B5] bg-white/05 px-3 py-1 border border-white/10 rounded-full w-fit block">
            Billing & Flexibility
          </span>
          <h1 className="text-4xl sm:text-5xl font-serif font-bold text-white leading-tight">Cancellation & Refund Policy</h1>
          <p className="text-xs text-[#FAF9F6]/50 font-medium">Last updated: July 14, 2026</p>
        </div>

        <div className="prose prose-invert max-w-none text-xs sm:text-sm text-[#FAF9F6]/80 leading-relaxed space-y-8">
          <p>
            ClosetRush is designed around convenience and flexibility. We don't lock you into long contracts, and you can change your subscription setup at any time. Below are the terms governing cancellation, pausing, and deposit refunds.
          </p>

          <div className="space-y-4">
            <h2 className="text-lg font-serif font-semibold text-white border-b border-white/10 pb-2">1. Subscription Cancellation</h2>
            <p>
              You can cancel your subscription plan at any time through your customer profile dashboard or by raising a support ticket.
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Cancellations must be requested at least <strong>48 hours prior</strong> to your next renewal billing date to avoid being charged for the subsequent cycle.</li>
              <li>Upon cancellation, your service will remain active until the end of your current paid billing period.</li>
              <li>A final pickup of the rented linens in your possession will be scheduled at the end of your billing period.</li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-serif font-semibold text-white border-b border-white/10 pb-2">2. Pause & Vacation Mode</h2>
            <p>
              Traveling or going home for holidays? You can pause your subscription.
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Plan pausing can be enabled from the dashboard for a duration ranging from 1 week up to 3 months.</li>
              <li>When paused, we stop the billing cycles and swap dispatches. You may choose to hold the sheets or request a pickup before you leave.</li>
            </ul>
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-serif font-semibold text-white border-b border-white/10 pb-2">3. Refund Policy</h2>
            <p>
              Because our linens undergo strict, individualized sanitization processing upon initial subscription dispatch, we do not offer pro-rated refunds for partially unused monthly cycles once the billing has gone through. However, you will continue to have access to swap services until the cycle ends.
            </p>
          </div>

          <div className="space-y-4">
            <h2 className="text-lg font-serif font-semibold text-white border-b border-white/10 pb-2">4. Security Deposit Returns</h2>
            <p>
              If your plan included a refundable security deposit:
            </p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Following subscription cancellation, a logistics agent will pick up all outstanding ClosetRush linen items.</li>
              <li>Once the linens are received at our warehouse, they are checked for severe non-correctable damages (e.g. burn holes, large ink stains, deep tears).</li>
              <li>Standard wear, wash fading, and minor laundry blemishes are expected and will not affect your refund.</li>
              <li>The deposit amount is automatically credited back to your original payment source within <strong>5 to 7 working days</strong> of inspection approval.</li>
            </ul>
          </div>

          {/* ── D2C Purchase Returns ── */}
          <div className="mt-16 pt-10 border-t border-white/10">
            <span className="text-[10px] font-mono font-black uppercase tracking-widest text-[#05D4B5] bg-white/05 px-3 py-1 border border-white/10 rounded-full inline-block mb-6">
              Direct Purchase Policy
            </span>
            <h2 className="text-2xl font-serif font-semibold text-white mb-2">D2C Bedding Purchase Returns &amp; Refunds</h2>
            <p className="text-xs text-[#FAF9F6]/50 mb-8">
              ⚠ This section applies to direct bedding purchases only, not rental subscriptions.
              It reflects our current business policy and is pending legal review before it is considered a binding consumer commitment.
              Subject to applicable consumer protection law.
            </p>

            <div className="space-y-8">
              <div className="space-y-4">
                <h3 className="text-base font-serif font-semibold text-white border-b border-white/10 pb-2">1. Return Request Window</h3>
                <p>You may submit a return request within <strong>7 days</strong> of confirmed delivery of your direct purchase order.</p>
                <p>The return window is calculated from the date your order was marked as delivered in our system. If your delivery timestamp was not recorded, your request will be reviewed manually by our team.</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-base font-serif font-semibold text-white border-b border-white/10 pb-2">2. Eligible Resolutions</h3>
                <p>For eligible return requests, you may choose:</p>
                <ul className="list-disc pl-5 space-y-2">
                  <li><strong>Refund</strong> — processed via your original payment method.</li>
                  <li><strong>Replacement</strong> — a replacement item dispatched subject to stock availability.</li>
                </ul>
                <p>Your preferred resolution is subject to admin review. We reserve the right to offer an alternative resolution where warranted.</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-base font-serif font-semibold text-white border-b border-white/10 pb-2">3. Return Shipping</h3>
                <p><strong>Free return pickup</strong> for the following company-caused issues:</p>
                <ul className="list-disc pl-5 space-y-2">
                  <li>Product arrived damaged.</li>
                  <li>Manufacturing defect.</li>
                  <li>Wrong product or wrong size delivered by us.</li>
                  <li>Missing items in the order.</li>
                </ul>
                <p className="mt-2"><strong>Customer-paid return shipping</strong> for customer-side reasons:</p>
                <ul className="list-disc pl-5 space-y-2">
                  <li>Customer selected the wrong size.</li>
                  <li>Change of mind.</li>
                </ul>
                <p>Return shipping charges for customer-side returns will be disclosed before you confirm the pickup arrangement. No charge will be applied without your confirmation.</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-base font-serif font-semibold text-white border-b border-white/10 pb-2">4. Condition Requirements</h3>
                <p>For <strong>change of mind</strong> and <strong>wrong size selected</strong> returns, the product must be:</p>
                <ul className="list-disc pl-5 space-y-2">
                  <li>Unused and unwashed.</li>
                  <li>Unopened and in its original packaging.</li>
                  <li>Free from any odours, marks or signs of use.</li>
                </ul>
                <p>Company-caused returns (damaged, defective, wrong item) have no condition requirement.</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-base font-serif font-semibold text-white border-b border-white/10 pb-2">5. Pre-Dispatch Cancellation</h3>
                <p>You may request cancellation of a direct purchase order before it has been physically dispatched from our warehouse.</p>
                <p>Cancellation requests are reviewed by our team. An order is only cancelled after team confirmation. If your order is dispatched before the cancellation is confirmed, the cancellation request will be automatically declined.</p>
                <p>Approved cancellations are refunded in full via your original payment method.</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-base font-serif font-semibold text-white border-b border-white/10 pb-2">6. How to Submit a Request</h3>
                <p>Log in to your ClosetRush account and visit the <strong>Returns &amp; Refunds</strong> section of your dashboard. You can select the relevant order and submit a return or cancellation request there.</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-base font-serif font-semibold text-white border-b border-white/10 pb-2">7. Consumer Rights</h3>
                <p>Nothing in this policy limits or excludes your statutory rights under applicable consumer protection law. Where the law provides broader rights, those rights apply.</p>
              </div>

              <div className="p-4 border border-[#05D4B5]/20 bg-[#05D4B5]/05 rounded-lg">
                <p className="text-xs text-[#05D4B5] font-semibold">
                  ⚠ This D2C returns policy is pending legal review. Exact refund timelines, shipping charge amounts and other terms will be confirmed and updated before they are presented as binding commitments to customers.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <Footer showWaitlist={false} />
    </div>
  );
}
