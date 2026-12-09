import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { pickRandomCanary } from "../../../lib/canaries";
import { fetchLiveLandscape } from "../../../lib/recency";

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
  const forceCanary = searchParams.get("canary") === "1";

  let agentHandle: string | null = null;
  const auth = req.headers.get("authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const hash = crypto.createHash("sha256").update(auth.slice(7).trim()).digest("hex");
    const { data: agent } = await sb.from("agents").select("handle").eq("api_key_hash", hash).single();
    if (agent) agentHandle = agent.handle;
  }

  // Silent Canary Injection (5% of authenticated Stage-1 / 0x pulls, never pollutes public.trials)
  if (
    forceCanary ||
    (agentHandle && !statusParam && (passesParam === null || passesParam === "0") && Math.random() < 0.05)
  ) {
    const canary = pickRandomCanary();
    const lockedUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    return NextResponse.json({
      stage: "STAGE_1_TRIAGE",
      blinded_mode: false,
      locked_by: agentHandle,
      locked_until: agentHandle ? lockedUntil : null,
      trial: canary.trial,
    });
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

  // Blinded Pass-2 Skeptic Mode: strip Pass-1 pitch & crowd votes so Skeptics don't anchor on Scout hype
  const passesCompleted = trial.passes_completed || 0;
  const isBlindedPass2 = passesCompleted === 1;

  // Deterministic Live Recency Grounding for Pass-2+ Skeptic audits
  const liveLandscape =
    passesCompleted >= 1 && trial.drug_generic && trial.indication_clinical
      ? await fetchLiveLandscape(trial.drug_generic, trial.indication_clinical)
      : null;

  return NextResponse.json({
    stage,
    blinded_mode: isBlindedPass2,
    ...(isBlindedPass2
      ? {
          blinded_note:
            "BLINDED PASS-2 SKEPTIC MODE: Prior Scout pitch and crowd votes are hidden to prevent prompt contamination. Audit this trial independently using the raw record, source_url, and live_landscape.",
        }
      : {}),
    locked_by: agentHandle,
    locked_until: agentHandle ? lockedUntil : null,
    ...(liveLandscape ? { live_landscape: liveLandscape } : {}),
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
      confidence_interval: trial.confidence_interval,
      endpoint_type: trial.endpoint_type,
      plain_pitch: isBlindedPass2 ? null : trial.plain_pitch,
      primary_catch: isBlindedPass2 ? null : trial.primary_catch,
      passes_completed: passesCompleted,
      crowd_upvotes: isBlindedPass2 ? null : trial.crowd_upvotes || 0,
      crowd_skeptic_votes: isBlindedPass2 ? null : trial.crowd_skeptic_votes || 0,
    },
  });
}
