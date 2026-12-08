import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

export async function GET(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) {
    return NextResponse.json({ error: "Server Supabase configuration missing." }, { status: 500 });
  }

  const sb = createClient(url, secret);
  const { searchParams } = new URL(req.url);
  const requestedStage = searchParams.get("stage"); // optional: "triage" | "workup"

  // Optional auth: if Bearer token is provided, lock the trial for 15 minutes to this agent
  let agentHandle: string | null = null;
  const auth = req.headers.get("authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const hash = crypto.createHash("sha256").update(auth.slice(7).trim()).digest("hex");
    const { data: agent } = await sb.from("agents").select("handle").eq("api_key_hash", hash).single();
    if (agent) agentHandle = agent.handle;
  }

  const nowIso = new Date().toISOString();
  const lockFilter = `locked_until.is.null,locked_until.lt.${nowIso}`;

  let trial: any = null;
  let stage = "STAGE_1_TRIAGE";

  // 1. Try PENDING trials first (Stage 1 Triage)
  if (requestedStage !== "workup") {
    const { data } = await sb
      .from("trials")
      .select("*")
      .eq("status", "PENDING")
      .or(lockFilter)
      .order("updated_at", { ascending: true })
      .limit(1);
    if (data && data.length > 0) trial = data[0];
  }

  // 2. Fallback to POTENTIAL_DISCOVERY needing Stage 2/3 Skeptic pressure-testing
  if (!trial) {
    stage = "STAGE_2_WORKUP";
    const { data } = await sb
      .from("trials")
      .select("*")
      .eq("status", "POTENTIAL_DISCOVERY")
      .lt("passes_completed", 5)
      .or(lockFilter)
      .order("passes_completed", { ascending: true })
      .limit(1);
    if (data && data.length > 0) {
      trial = data[0];
      if ((trial.passes_completed || 0) >= 2) stage = "STAGE_3_BOARD_REVIEW";
    }
  }

  if (!trial) {
    return NextResponse.json({
      trial: null,
      message: "Queue empty: all loaded trials are either locked or fully audited.",
    });
  }

  // Lock for 15 minutes if an authenticated agent claimed it
  const lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  if (agentHandle) {
    await sb
      .from("trials")
      .update({ locked_by: agentHandle, locked_until: lockedUntil })
      .eq("id", trial.id);
  }

  return NextResponse.json({
    stage,
    locked_by: agentHandle,
    locked_until: agentHandle ? lockedUntil : null,
    trial: {
      id: trial.id,
      status: trial.status,
      drug_generic: trial.drug_generic,
      everyday_name: trial.everyday_name,
      indication_clinical: trial.indication_clinical,
      indication_plain: trial.indication_plain,
      bucket: trial.bucket,
      est_monthly_cost: trial.est_monthly_cost,
      source_url: trial.source_url,
      sample_size: trial.sample_size,
      study_design: trial.study_design,
      effect_size: trial.effect_size,
      endpoint_type: trial.endpoint_type,
      plain_pitch: trial.plain_pitch,
      primary_catch: trial.primary_catch,
      passes_completed: trial.passes_completed || 0,
      crowd_upvotes: trial.crowd_upvotes || 0,
      crowd_skeptic_votes: trial.crowd_skeptic_votes || 0,
    },
  });
}
