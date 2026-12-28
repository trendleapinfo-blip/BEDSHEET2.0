import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { verifyToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import User from "@/models/User";
import { rateLimit, getClientIp } from "@/lib/rateLimiter";

export async function GET() {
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

    await dbConnect();

    const user = await User.findById(decoded.userId)
      .select("savedAddresses defaultAddressId")
      .lean();

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({
      addresses: user.savedAddresses || [],
      defaultAddressId: user.defaultAddressId || null,
    });
  } catch (error) {
    console.error("[GET /api/user/addresses] Error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

export async function POST(request) {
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

    const ip = getClientIp(request);
    const rl = rateLimit(ip, "add_address", { limit: 10, windowSecs: 300 });
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const {
      recipientName,
      mobile,
      flatNo,
      building,
      area,
      landmark,
      pincode,
      city,
      state,
      country,
      addressType,
      lat,
      lng,
    } = body;

    // Validate required fields
    if (!recipientName?.trim()) {
      return NextResponse.json({ error: "Recipient name is required." }, { status: 400 });
    }
    if (!mobile || !/^\d{10}$/.test(mobile.trim())) {
      return NextResponse.json({ error: "Enter a valid 10-digit mobile number." }, { status: 400 });
    }
    if (!flatNo?.trim()) {
      return NextResponse.json({ error: "Flat / house number is required." }, { status: 400 });
    }
    if (!building?.trim()) {
      return NextResponse.json({ error: "Building and street are required." }, { status: 400 });
    }
    if (!area?.trim()) {
      return NextResponse.json({ error: "Area / locality is required." }, { status: 400 });
    }
    if (!pincode || !/^[1-9]\d{5}$/.test(pincode.trim())) {
      return NextResponse.json({ error: "Enter a valid 6-digit Indian PIN code." }, { status: 400 });
    }
    if (!city?.trim()) {
      return NextResponse.json({ error: "City is required." }, { status: 400 });
    }
    if (!state?.trim()) {
      return NextResponse.json({ error: "State is required." }, { status: 400 });
    }

    await dbConnect();

    const user = await User.findById(decoded.userId).select("status savedAddresses defaultAddressId").lean();
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    if (user.status !== "ACTIVE") {
      return NextResponse.json({ error: "Your account is not active." }, { status: 403 });
    }
    if ((user.savedAddresses || []).length >= 10) {
      return NextResponse.json({ error: "You can save up to 10 addresses." }, { status: 400 });
    }

    const addressId = randomUUID();
    const isFirst = (user.savedAddresses || []).length === 0;

    const newAddr = {
      addressId,
      recipientName: recipientName.trim(),
      mobile: mobile.trim(),
      flatNo: flatNo.trim(),
      building: building.trim(),
      area: area.trim(),
      landmark: landmark?.trim() || "",
      pincode: pincode.trim(),
      city: city.trim(),
      state: state.trim(),
      country: country?.trim() || "India",
      addressType: ["Home", "Work", "Other"].includes(addressType) ? addressType : "Home",
      lat: lat != null ? Number(lat) : null,
      lng: lng != null ? Number(lng) : null,
    };

    const updateOp = {
      $push: { savedAddresses: newAddr },
    };
    if (isFirst) {
      updateOp.$set = { defaultAddressId: addressId };
    }

    const updated = await User.findByIdAndUpdate(
      decoded.userId,
      updateOp,
      { new: true, select: "savedAddresses defaultAddressId" }
    ).lean();

    const savedAddr = updated.savedAddresses.find((a) => a.addressId === addressId);

    return NextResponse.json(
      {
        address: savedAddr,
        defaultAddressId: updated.defaultAddressId,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/user/addresses] Error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
