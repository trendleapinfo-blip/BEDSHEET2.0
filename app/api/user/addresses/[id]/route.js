import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import User from "@/models/User";

export async function PUT(request, { params }) {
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

    // Verify the address belongs to this user
    const user = await User.findOne({
      _id: decoded.userId,
      "savedAddresses.addressId": id,
    }).select("savedAddresses defaultAddressId").lean();

    if (!user) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }

    // Build the update using the positional $ operator
    const updateFields = {
      "savedAddresses.$.recipientName": recipientName.trim(),
      "savedAddresses.$.mobile": mobile.trim(),
      "savedAddresses.$.flatNo": flatNo.trim(),
      "savedAddresses.$.building": building.trim(),
      "savedAddresses.$.area": area.trim(),
      "savedAddresses.$.landmark": landmark?.trim() || "",
      "savedAddresses.$.pincode": pincode.trim(),
      "savedAddresses.$.city": city.trim(),
      "savedAddresses.$.state": state.trim(),
      "savedAddresses.$.country": country?.trim() || "India",
      "savedAddresses.$.addressType": ["Home", "Work", "Other"].includes(addressType) ? addressType : "Home",
      "savedAddresses.$.lat": lat != null ? Number(lat) : null,
      "savedAddresses.$.lng": lng != null ? Number(lng) : null,
    };

    const updated = await User.findOneAndUpdate(
      { _id: decoded.userId, "savedAddresses.addressId": id },
      { $set: updateFields },
      { new: true, select: "savedAddresses defaultAddressId" }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }

    const updatedAddr = updated.savedAddresses.find((a) => a.addressId === id);

    return NextResponse.json({
      address: updatedAddr,
      defaultAddressId: updated.defaultAddressId,
    });
  } catch (error) {
    console.error("[PUT /api/user/addresses/[id]] Error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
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
    }).select("savedAddresses defaultAddressId").lean();

    if (!user) {
      return NextResponse.json({ error: "Address not found." }, { status: 404 });
    }

    // Pull the address
    await User.findByIdAndUpdate(decoded.userId, {
      $pull: { savedAddresses: { addressId: id } },
    });

    // Recalculate defaultAddressId
    const remaining = (user.savedAddresses || []).filter((a) => a.addressId !== id);
    let newDefaultId = user.defaultAddressId;

    if (user.defaultAddressId === id) {
      newDefaultId = remaining.length > 0 ? remaining[0].addressId : null;
    }

    await User.findByIdAndUpdate(decoded.userId, {
      $set: { defaultAddressId: newDefaultId },
    });

    return NextResponse.json({ success: true, defaultAddressId: newDefaultId });
  } catch (error) {
    console.error("[DELETE /api/user/addresses/[id]] Error:", error);
    return NextResponse.json({ error: "Internal server error." }, { status: 500 });
  }
}
