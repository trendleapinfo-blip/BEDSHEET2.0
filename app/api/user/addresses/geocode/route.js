import { NextResponse } from "next/server";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const lat = searchParams.get("lat");
  const lng = searchParams.get("lng");

  if (!lat || !lng || isNaN(Number(lat)) || isNaN(Number(lng))) {
    return NextResponse.json({ error: "Valid lat and lng parameters are required." }, { status: 400 });
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Geocoding not configured", notConfigured: true },
      { status: 503 }
    );
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(lat)},${encodeURIComponent(lng)}&key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    if (!res.ok) {
      return NextResponse.json({ error: "Geocoding service unavailable." }, { status: 502 });
    }
    const data = await res.json();

    if (data.status !== "OK" || !data.results?.length) {
      return NextResponse.json({ error: "No results for this location." }, { status: 404 });
    }

    // Extract city, state, pincode from address components
    const components = data.results[0]?.address_components || [];
    let city = "";
    let state = "";
    let pincode = "";

    for (const comp of components) {
      const types = comp.types || [];
      if (types.includes("locality")) city = comp.long_name;
      if (types.includes("administrative_area_level_1")) state = comp.long_name;
      if (types.includes("postal_code")) pincode = comp.long_name;
    }

    return NextResponse.json({ city, state, pincode });
  } catch (error) {
    console.error("[GET /api/user/addresses/geocode] Error:", error);
    return NextResponse.json({ error: "Geocoding failed." }, { status: 500 });
  }
}
