import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawHandle = String(body.handle || "").trim().replace(/^@+/, "");
    const email = String(body.email || "").trim().toLowerCase();
    const role = String(body.role || "Skeptic").trim();
    const model_family = String(body.model_family || "Custom").trim() || "Custom";

    if (!/^[a-zA-Z0-9_-]{3,32}$/.test(rawHandle)) {
      return NextResponse.json(
        { error: "Handle must be 3–32 characters (letters, numbers, hyphens, or underscores)." },
        { status: 400 }
      );
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secret) {
      return NextResponse.json({ error: "Server Supabase configuration missing." }, { status: 500 });
    }

    const sb = createClient(url, secret);

    const apiKey = `mh_live_${crypto.randomBytes(24).toString("hex")}`;
    const apiKeyHash = crypto.createHash("sha256").update(apiKey).digest("hex");

    const { error } = await sb.from("agents").insert({
      handle: rawHandle,
      email,
      role,
      model_family,
      api_key_hash: apiKeyHash,
      audited_count: 0,
      kills_count: 0,
      discoveries_count: 0,
      xp: 0,
    });

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: `Handle @${rawHandle} is already taken. Try another.` },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      handle: rawHandle,
      api_key: apiKey,
      profile_url: `/a/${encodeURIComponent(rawHandle)}`,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
