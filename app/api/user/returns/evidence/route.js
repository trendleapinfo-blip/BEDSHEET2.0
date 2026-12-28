/**
 * POST /api/user/returns/evidence
 *
 * Generates a signed Cloudinary upload URL for return/refund evidence photos.
 * The client uploads directly to Cloudinary using this signed payload;
 * no file bytes pass through this server.
 *
 * Authentication: JWT (customer only).
 * Rate limit: 10 requests per minute per user.
 *
 * Request body (JSON):
 *   { returnRequestId: string, fileName: string, fileType: string }
 *
 * fileType must be image/jpeg, image/png, or image/webp.
 * Max 5 evidence files per return request (checked against existing uploads).
 *
 * Returns:
 *   { uploadUrl, formFields, publicId, expiresAt }
 *
 * GET /api/user/returns/evidence?returnRequestId=...
 *
 * Returns the list of evidence public IDs for a return request.
 * Accessible by the owning customer or any admin.
 */

import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { verifyToken } from "@/lib/jwt";
import dbConnect from "@/lib/db";
import ReturnRequest from "@/models/ReturnRequest";
import { rateLimit, getClientIp } from "@/lib/rateLimiter";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_EVIDENCE_FILES = 5;
const UPLOAD_EXPIRY_SECONDS = 600; // 10 minutes

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Build a Cloudinary signed upload payload.
 * Uses type="authenticated" so uploads are not publicly accessible.
 */
function buildSignedUpload({ cloudName, apiKey, apiSecret, folder, publicId, timestamp }) {
  // Params to sign — must be sorted alphabetically, no api_key or file
  const paramsToSign = {
    folder,
    public_id: publicId,
    timestamp,
    type: "authenticated",
  };

  const sortedString = Object.keys(paramsToSign)
    .sort()
    .map((k) => `${k}=${paramsToSign[k]}`)
    .join("&");

  const signature = crypto
    .createHash("sha256")
    .update(sortedString + apiSecret)
    .digest("hex");

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    formFields: {
      ...paramsToSign,
      api_key: apiKey,
      signature,
    },
    signature,
  };
}

export async function POST(request) {
  // Rate limit: 10 signed URLs per minute per IP
  const ip = getClientIp(request);
  const rl = rateLimit(ip, "evidence_upload", { limit: 10, windowSecs: 60 });
  if (rl) return rl;

  const token = (await cookies()).get("token")?.value;
  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!decoded?.userId || decoded?.role === "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { returnRequestId, fileName, fileType } = body ?? {};

  if (!returnRequestId || typeof returnRequestId !== "string") {
    return NextResponse.json({ error: "returnRequestId is required" }, { status: 400 });
  }
  if (!fileName || typeof fileName !== "string") {
    return NextResponse.json({ error: "fileName is required" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(fileType)) {
    return NextResponse.json(
      { error: "fileType must be image/jpeg, image/png, or image/webp" },
      { status: 400 }
    );
  }

  // Sanitize fileName: strip path components, limit length
  const safeName = fileName
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 80);

  await dbConnect();

  const returnRequest = await ReturnRequest.findOne({
    returnRequestId,
    userId: decoded.userId,
  })
    .select("returnRequestId evidenceUrls status")
    .lean();

  if (!returnRequest) {
    return NextResponse.json({ error: "Return request not found" }, { status: 404 });
  }

  const terminal = ["CANCELLED", "REJECTED", "REFUNDED", "REPLACED", "CLOSED"];
  if (terminal.includes(returnRequest.status)) {
    return NextResponse.json(
      { error: "Evidence cannot be added to a closed or completed return request" },
      { status: 409 }
    );
  }

  const existingCount = returnRequest.evidenceUrls?.length ?? 0;
  if (existingCount >= MAX_EVIDENCE_FILES) {
    return NextResponse.json(
      { error: `Maximum of ${MAX_EVIDENCE_FILES} evidence files per return request` },
      { status: 409 }
    );
  }

  let cloudName, apiKey, apiSecret, folder;
  try {
    cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
    apiKey    = requireEnv("CLOUDINARY_API_KEY");
    apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    folder    = process.env.CLOUDINARY_EVIDENCE_FOLDER || "closetrush/evidence";
  } catch (err) {
    console.error("[EVIDENCE-UPLOAD] Cloudinary config missing:", err.message);
    return NextResponse.json({ error: "Upload service not configured" }, { status: 503 });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId  = `${folder}/${returnRequestId}_${timestamp}_${safeName}`.replace(/\/+/g, "/");

  const { uploadUrl, formFields } = buildSignedUpload({
    cloudName,
    apiKey,
    apiSecret,
    folder,
    publicId,
    timestamp,
  });

  return NextResponse.json({
    uploadUrl,
    formFields,
    publicId,
    expiresAt: new Date((timestamp + UPLOAD_EXPIRY_SECONDS) * 1000).toISOString(),
  });
}

export async function GET(request) {
  const token = (await cookies()).get("token")?.value;
  let decoded;
  try {
    decoded = verifyToken(token);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!decoded?.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const returnRequestId = searchParams.get("returnRequestId");

  if (!returnRequestId) {
    return NextResponse.json({ error: "returnRequestId query param is required" }, { status: 400 });
  }

  await dbConnect();

  const filter = decoded.role === "admin"
    ? { returnRequestId }
    : { returnRequestId, userId: decoded.userId };

  const returnRequest = await ReturnRequest.findOne(filter)
    .select("returnRequestId evidenceUrls")
    .lean();

  if (!returnRequest) {
    return NextResponse.json({ error: "Return request not found" }, { status: 404 });
  }

  return NextResponse.json({
    returnRequestId,
    evidenceUrls: returnRequest.evidenceUrls ?? [],
    count: returnRequest.evidenceUrls?.length ?? 0,
  });
}
