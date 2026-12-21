import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { HEALTH_TAG } from "@/lib/health/constants";

/**
 * Called by the homelab health-sync worker right after it pushes new data,
 * so /health refreshes in seconds instead of waiting for the hourly ISR.
 *
 *   curl -X POST https://kshitizkamal.in/api/revalidate -H "x-revalidate-secret: $REVALIDATE_SECRET"
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get("x-revalidate-secret") !== secret) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  revalidateTag(HEALTH_TAG, { expire: 0 });
  revalidatePath("/health");
  revalidatePath("/"); // home page shows a live health tile
  return NextResponse.json({ ok: true, revalidated: HEALTH_TAG });
}
