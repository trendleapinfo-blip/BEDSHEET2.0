import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import User from "@/models/User";

export async function PATCH(request, { params }) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("token")?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return NextResponse.json({ error: "Invalid session token." }, { status: 401 });
    }

    const { id } = await params;

    await dbConnect();

    // Verify the address belongs to this user
    const user = await User.findOne({
      _id: decoded.userId,
      "savedAddresses.addressId": id,
    }).select("_id").lean();

    if (!user) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }

    await User.findByIdAndUpdate(decoded.userId, {
      $set: { defaultAddressId: id },
    });

    return NextResponse.json({ defaultAddressId: id });
  } catch (error) {
    console.error("[PATCH /api/user/addresses/[id]/default] Error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
