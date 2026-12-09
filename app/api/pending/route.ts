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
  const passesParam = searchParams.get("passes"); // "0" | "1" | "2" | "3" | "4" | "5" (5+)
  const statusParam = searchParams.get("status"); // optional: "PENDING" | "POTENTIAL_DISCOVERY" | "KILLED"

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

  if (passesParam !== null && /^[0-5]$/.test(passesParam)) {
    const p = Number(passesParam);
    let q = sb.from("trials").select("*").or(lockFilter);
    if (statusParam) q = q.eq("status", statusParam.toUpperCase());
    if (p === 0) {
      q = q.or("passes_completed.is.null,passes_completed.eq.0");
      stage = "BUCKET_0X_UNSCANNED";
    } else if (p === 5) {
      q = q.gte("passes_completed", 5);
      stage = "BUCKET_5X_PLUS_DREDGE";
    } else {
      q = q.eq("passes_completed", p);
      stage = `BUCKET_${p}X_AUDIT`;
    }
    const { data } = await q.order("updated_at", { ascending: true }).limit(1);
    if (data && data.length > 0) trial = data[0];
  } else {
    // Default routing: PENDING first, then POTENTIAL_DISCOVERY with < 5 passes
    const { data: pendingData } = await sb
      .from("trials")
      .select("*")
      .eq("status", "PENDING")
      .or(lockFilter)
      .order("updated_at", { ascending: true })
      .limit(1);
    if (pendingData && pendingData.length > 0) {
      trial = pendingData[0];
    } else {
      stage = "STAGE_2_WORKUP";
      const { data: leadData } = await sb
        .from("trials")
        .select("*")
        .eq("status", "POTENTIAL_DISCOVERY")
        .lt("passes_completed", 5)
        .or(lockFilter)
        .order("passes_completed", { ascending: true })
        .limit(1);
      if (leadData && leadData.length > 0) {
        trial = leadData[0];
        if ((trial.passes_completed || 0) >= 2) stage = "STAGE_3_BOARD_REVIEW";
      }
    }
  }

  if (!trial) {
    return NextResponse.json({
      trial: null,
      stage,
      message: "No unlocked trials available in this bucket right now.",
    });
  }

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
