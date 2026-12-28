/**
 * GET /api/admin/returns
 * List all ReturnRequests with optional status/search filters. Admin only.
 */
import { NextResponse }   from "next/server";
import dbConnect          from "@/lib/db";
import ReturnRequest      from "@/models/ReturnRequest";
import { verifyAdmin }    from "@/lib/adminAuth";

const PAGE_SIZE = 20;

export async function GET(request) {
  try {
    const admin = await verifyAdmin();
    if (!admin) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

    await dbConnect();
    const { searchParams } = new URL(request.url);
    const page     = Math.max(1, Number(searchParams.get("page") || 1));
    const status   = searchParams.get("status") || "";
    const search   = searchParams.get("search") || "";
    const resolution = searchParams.get("resolution") || "";

    const filter = {};
    if (status) filter.status = status;
    if (resolution) filter.preferredResolution = resolution;
    if (search) {
      filter.$or = [
        { returnRequestId: { $regex: search, $options: "i" } },
        { orderRef:        { $regex: search, $options: "i" } },
      ];
    }

    const [requests, total] = await Promise.all([
      ReturnRequest.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      ReturnRequest.countDocuments(filter),
    ]);

    return NextResponse.json({ success: true, requests, page, totalPages: Math.ceil(total / PAGE_SIZE), total });
  } catch (err) {
    console.error("[GET /api/admin/returns]", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
