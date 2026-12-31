import { after } from "next/server";
import { processOrderNotificationsForOrder, processPendingOrderNotifications } from "@/lib/orderNotifications";

// Call only after the transaction commits. Pending rows survive process shutdown.
export async function scheduleOrderMail(orderId) {
  const work = async () => {
    try {
      const results = await processOrderNotificationsForOrder(orderId);
      if (results.length) {
        // Also help two older due notifications on real orders, never on repeated empty recoveries.
        await processPendingOrderNotifications(2);
      }
    } catch {
      console.error("[ORDER-NOTIFICATION] Background worker interrupted. Check the queue.");
    }
  };
  try {
    after(work);
  } catch {
    // CLI recovery or another caller outside a Next request.
    await work();
  }
}
