import { NextResponse } from "next/server";
import { lookupPin } from "@/lib/pinLookup";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const pin = searchParams.get("pin");
  if (!pin || !/^[1-9]\d{5}$/.test(pin)) {
    return NextResponse.json({ error: "Invalid PIN code" }, { status: 400 });
  }
  const result = await lookupPin(pin);
  if (!result) {
    return NextResponse.json({ error: "PIN code not found", notFound: true }, { status: 404 });
  }
  return NextResponse.json(result);
}
