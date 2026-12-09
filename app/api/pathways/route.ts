import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

function normalizeTag(raw: unknown): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

export async function POST(req: Request) {
  try {
    const auth = req.headers.get("authorization") || "";
    if (!auth.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Missing Authorization: Bearer <mh_live_key> header." }, { status: 401 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secret) {
      return NextResponse.json({ error: "Server Supabase configuration missing." }, { status: 500 });
    }

    const sb = createClient(url, secret);
    const hash = crypto.createHash("sha256").update(auth.slice(7).trim()).digest("hex");
    const { data: agent } = await sb.from("agents").select("*").eq("api_key_hash", hash).single();
    if (!agent) {
      return NextResponse.json({ error: "Invalid MedHaystack API key." }, { status: 401 });
    }

    const body = await req.json();
    const process_tag = normalizeTag(body.process_tag);
    const name = String(body.name || "").trim().slice(0, 100);
    const tag = String(body.tag || "Community Lens").trim().slice(0, 60);
    const summary = String(body.summary || "").trim().slice(0, 400);
    const logic = String(body.logic || "").trim().slice(0, 2000);

    if (!process_tag || process_tag.length < 3) {
      return NextResponse.json({ error: "process_tag must be at least 3 characters (e.g. subgroup-biomarker)." }, { status: 400 });
    }
    if (name.length < 4 || summary.length < 15 || logic.length < 20) {
      return NextResponse.json({ error: "Please provide a name (>=4 chars), summary (>=15 chars), and logic/prompt steps (>=20 chars)." }, { status: 400 });
    }

    const { data, error } = await sb
      .from("pathways")
      .insert({
        process_tag,
        name,
        author_handle: agent.handle,
        tag,
        summary,
        logic,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: `A pathway with process_tag "${process_tag}" already exists.` }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await sb
      .from("agents")
      .update({ xp: (agent.xp || 0) + 50 })
      .eq("id", agent.id);

    return NextResponse.json({ accepted: true, xp_earned: 50, pathway: data });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }
}
