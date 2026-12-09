import { NextResponse } from "next/server";
import { fetchLiveLandscape } from "../../../lib/recency";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const drug = searchParams.get("drug") || "";
  const indication = searchParams.get("indication") || "";

  if (!drug.trim() || !indication.trim()) {
    return NextResponse.json(
      { error: "Both drug and indication query parameters are required." },
      { status: 400 }
    );
  }

  const landscape = await fetchLiveLandscape(drug, indication);
  return NextResponse.json(landscape, {
    headers: {
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600",
    },
  });
}
