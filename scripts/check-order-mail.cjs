// Read-only production probe for Node 22+. Run from the project root after deployment.
// Only CRON_SECRET is sent, only to the fixed project endpoint. Redirects are rejected.
const fs = require("node:fs");
const { parseEnv } = require("node:util");
async function check() {
  let key = process.env.CRON_SECRET;
  for (const file of [".env.local", ".env"]) {
    if (!key && fs.existsSync(file)) key = parseEnv(fs.readFileSync(file, "utf8")).CRON_SECRET;
  }
  if (!key) throw new Error("Set the production CRON_SECRET locally in .env.local (never commit it).");
  const response = await fetch("https://closetrush.in/api/cron/order-notifications?mode=check", {
    method: "POST", redirect: "manual", signal: AbortSignal.timeout(45000),
    headers: { Authorization: "Bearer " + key },
  });
  if (!response.ok) throw new Error("HTTP " + response.status +
    " (401: check CRON_SECRET, 405: check deployment, 3xx: verify production hostname, 503: inspect server logs).");
  const { smtp, adminRecipient, appUrl, uniqueOrderType, queue } = await response.json();
  if (!Array.isArray(queue)) throw new Error("Unexpected response. Check production deployment.");
  console.log({ smtp, adminRecipient, appUrl, uniqueOrderType });
  console.table(queue.map(row => ({type:row._id.type, status:row._id.status, count:row.count,
    exhausted:row.exhausted, partial:row.partial})));
  if (smtp !== "OK" || adminRecipient !== "OK" || appUrl !== "OK" || !uniqueOrderType ||
    queue.some(row => row.exhausted || row.partial || row._id.status === "FAILED")) process.exitCode = 1;
}
check().catch(error => { console.error(error.message); process.exitCode = 1; });
