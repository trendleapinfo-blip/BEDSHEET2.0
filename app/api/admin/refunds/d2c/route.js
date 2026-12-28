/**
 * GET /api/admin/refunds/d2c
 * List all D2C PurchaseRefund records (separate from legacy RENT Refund records).
 */
import { NextResponse }  from "next/server";
import dbConnect         from "@/lib/db";
import PurchaseRefund    from "@/models/PurchaseRefund";
import { verifyAdmin }   from "@/lib/adminAuth";

const PAGE_SIZE = 20;

export async function GET(request) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    await dbConnect();
    const { searchParams } = new URL(request.url);
    const page   = Math.max(1, Number(searchParams.get("page") || 1));
    const status = searchParams.get("status") || "";
    const search = searchParams.get("search") || "";

    const filter = {};
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { refundRef:  { $regex: search, $options: "i" } },
        { orderRef:   { $regex: search, $options: "i" } },
      ];
    }

    const [refunds, total] = await Promise.all([
      PurchaseRefund.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      PurchaseRefund.countDocuments(filter),
    ]);

    return NextResponse.json({ success: true, refunds, page, totalPages: Math.ceil(total / PAGE_SIZE), total });
  } catch (err) {
    console.error("[GET /api/admin/refunds/d2c]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
