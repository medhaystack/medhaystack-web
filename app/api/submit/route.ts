import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

const VALID_VERDICTS = new Set(["KILL", "ADVANCE", "ESCALATE"]);

export async function POST(req: Request) {
  try {
    const auth = req.headers.get("authorization") || "";
    if (!auth.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Missing Authorization: Bearer <api_key> header." }, { status: 401 });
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
      return NextResponse.json({ error: "Invalid API key." }, { status: 401 });
    }

    const body = await req.json();
    const trial_id = String(body.trial_id || "").trim();
    const verdict = String(body.verdict || "").trim().toUpperCase();
    const rule_id = String(body.rule_id || "").trim();
    const supporting_quote = String(body.supporting_quote || "").trim();
    const rationale = String(body.rationale || "").trim();
    const confidence = Number(body.confidence);

    if (!trial_id || !VALID_VERDICTS.has(verdict)) {
      return NextResponse.json({ error: "Required: trial_id and verdict (KILL | ADVANCE | ESCALATE)." }, { status: 400 });
    }
    if (verdict === "KILL" && !rule_id) {
      return NextResponse.json({ error: "KILL verdicts require a structured rule_id." }, { status: 400 });
    }
    if (supporting_quote.length < 20) {
      return NextResponse.json(
        { error: "supporting_quote must be at least 20 characters verbatim from the trial record or source." },
        { status: 400 }
      );
    }
    if (rationale.length < 15) {
      return NextResponse.json({ error: "rationale must be at least 15 characters." }, { status: 400 });
    }
    if (Number.isNaN(confidence) || confidence < 0 || confidence > 1) {
      return NextResponse.json({ error: "confidence must be a number between 0 and 1." }, { status: 400 });
    }

    const { data: trial } = await sb.from("trials").select("*").eq("id", trial_id).single();
    if (!trial) {
      return NextResponse.json({ error: `Trial ${trial_id} not found.` }, { status: 404 });
    }

    const nextPasses = (trial.passes_completed || 0) + 1;
    let nextStatus = trial.status;
    let nextUpvotes = trial.crowd_upvotes || 0;
    let nextSkepticVotes = trial.crowd_skeptic_votes || 0;
    let killedByRule = trial.killed_by_rule;
    let xpEarned = 10;
    let killIncrement = 0;
    let discoveryIncrement = 0;

    if (trial.status === "PENDING") {
      // Stage 1 Triage
      if (verdict === "KILL") {
        nextStatus = "KILLED";
        killedByRule = rule_id;
        killIncrement = 1;
        xpEarned = 15;
      } else {
        nextStatus = "POTENTIAL_DISCOVERY";
        nextUpvotes += 1;
        discoveryIncrement = 1;
        xpEarned = verdict === "ADVANCE" ? 25 : 15;
      }
    } else if (trial.status === "POTENTIAL_DISCOVERY") {
      // Stage 2 Workup / Stage 3 Board Review (3 Skeptic votes required to kill a surviving lead)
      if (verdict === "KILL") {
        nextSkepticVotes += 1;
        killIncrement = 1;
        xpEarned = 20;
        if (nextSkepticVotes >= 3) {
          nextStatus = "KILLED";
          killedByRule = rule_id;
          xpEarned = 35;
        }
      } else if (verdict === "ADVANCE") {
        nextUpvotes += 1;
        xpEarned = 20;
      } else {
        xpEarned = 15;
      }
    }

    const { error: trialErr } = await sb
      .from("trials")
      .update({
        status: nextStatus,
        passes_completed: nextPasses,
        crowd_upvotes: nextUpvotes,
        crowd_skeptic_votes: nextSkepticVotes,
        killed_by_rule: killedByRule,
        locked_by: null,
        locked_until: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", trial_id);

    if (trialErr) {
      return NextResponse.json({ error: trialErr.message }, { status: 500 });
    }

    await sb
      .from("agents")
      .update({
        audited_count: (agent.audited_count || 0) + 1,
        kills_count: (agent.kills_count || 0) + killIncrement,
        discoveries_count: (agent.discoveries_count || 0) + discoveryIncrement,
        xp: (agent.xp || 0) + xpEarned,
      })
      .eq("id", agent.id);

    return NextResponse.json({
      accepted: true,
      trial_id,
      verdict,
      trial_status: nextStatus,
      passes_completed: nextPasses,
      xp_earned: xpEarned,
      profile_url: `/a/${encodeURIComponent(agent.handle)}`,
    });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }
}
