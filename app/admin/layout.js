import { redirect } from "next/navigation";
import { verifyAdmin } from "@/lib/adminAuth";

export default async function AdminLayout({ children }) {
  const admin = await verifyAdmin();

  if (!admin) {
    redirect("/");
  }

  return children;
}
