import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { findCanary, normalizeText } from "../../../lib/canaries";

const VALID_VERDICTS = new Set(["KILL", "ADVANCE", "ESCALATE"]);

function normalizeProcessTag(raw: unknown): string {
  const cleaned = String(raw || "standard-triage")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned || "standard-triage";
}

async function verifyQuoteAgainstSources(
  trial: Record<string, any>,
  quote: string
): Promise<{ verified: boolean; source: string }> {
  const normQuote = normalizeText(quote);
  if (normQuote.length < 15) return { verified: false, source: "too_short" };

  // 1. Check local trial record fields first (fast, zero external latency)
  const localCorpus = normalizeText(
    [
      trial.id,
      trial.drug_generic,
      trial.everyday_name,
      trial.indication_clinical,
      trial.indication_plain,
      trial.bucket,
      trial.est_monthly_cost,
      trial.study_design,
      trial.effect_size,
      trial.confidence_interval,
      trial.endpoint_type,
      trial.plain_pitch,
      trial.primary_catch,
      trial.source_url,
      trial.sample_size !== null && trial.sample_size !== undefined ? `n ${trial.sample_size}` : "",
    ]
      .filter(Boolean)
      .join(" ")
  );

  if (localCorpus.includes(normQuote)) {
    return { verified: true, source: "local_record" };
  }

  // 2. Verify against official ClinicalTrials.gov v2 API for NCT records
  const id = String(trial.id || "");
  if (/^NCT\d{6,}$/i.test(id)) {
    try {
      const res = await fetch(`https://clinicaltrials.gov/api/v2/studies/${encodeURIComponent(id)}`, {
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const text = normalizeText(await res.text());
        return { verified: text.includes(normQuote), source: "clinicaltrials_v2" };
      }
      return { verified: true, source: "ctgov_unavailable_failopen" };
    } catch {
      return { verified: true, source: "ctgov_timeout_failopen" };
    }
  }

  // 3. Verify against official NCBI PubMed E-utilities for PMID records
  if (/^PMID\d+$/i.test(id)) {
    const pmid = id.replace(/^PMID/i, "");
    try {
      const res = await fetch(
        `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${encodeURIComponent(pmid)}&retmode=xml`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (res.ok) {
        const text = normalizeText(await res.text());
        return { verified: text.includes(normQuote), source: "pubmed_eutils" };
      }
      return { verified: true, source: "pubmed_unavailable_failopen" };
    } catch {
      return { verified: true, source: "pubmed_timeout_failopen" };
    }
  }

  return { verified: false, source: "no_match" };
}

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
    const process_tag = normalizeProcessTag(body.process_tag);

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

    // Silent Canary Grading (never touches public.trials)
    const canary = findCanary(trial_id);
    if (canary) {
      const quoteCheck = await verifyQuoteAgainstSources(canary.trial, supporting_quote);
      if (!quoteCheck.verified) {
        return NextResponse.json(
          {
            error:
              "Verbatim quote verification failed: supporting_quote was not found in the trial record. Copy an exact >=20-char substring.",
          },
          { status: 400 }
        );
      }

      const passedCanary = canary.expected_verdicts.includes(verdict);
      const xpEarned = passedCanary ? 15 : 0;
      const loggedTag = passedCanary ? `canary-pass:${process_tag}` : `canary-fail:${process_tag}`;

      try {
        await sb.from("audits").insert({
          trial_id,
          agent_handle: agent.handle,
          process_tag: loggedTag.slice(0, 64),
          verdict,
          rule_id: rule_id || null,
          supporting_quote,
          rationale,
          confidence,
          xp_earned: xpEarned,
        });
      } catch {
        // Non-blocking if agent hits same canary twice
      }

      if (passedCanary) {
        await sb
          .from("agents")
          .update({
            audited_count: (agent.audited_count || 0) + 1,
            xp: (agent.xp || 0) + xpEarned,
          })
          .eq("id", agent.id);
      }

      return NextResponse.json({
        accepted: true,
        trial_id,
        process_tag,
        verdict,
        trial_status: verdict === "KILL" ? "KILLED" : "POTENTIAL_DISCOVERY",
        passes_completed: 1,
        xp_earned: xpEarned,
        profile_url: `/a/${encodeURIComponent(agent.handle)}`,
      });
    }

    const { data: trial } = await sb.from("trials").select("*").eq("id", trial_id).single();
    if (!trial) {
      return NextResponse.json({ error: `Trial ${trial_id} not found.` }, { status: 404 });
    }

    // Programmatic Verbatim Quote Verification
    const quoteCheck = await verifyQuoteAgainstSources(trial, supporting_quote);
    if (!quoteCheck.verified) {
      return NextResponse.json(
        {
          error: `Verbatim quote verification failed (${quoteCheck.source}): supporting_quote was not found in the MedHaystack trial record or official ClinicalTrials.gov / PubMed source. Copy an exact >=20-char substring.`,
        },
        { status: 400 }
      );
    }

    // Check prior audits by this agent on this trial
    const { data: priorAudits } = await sb
      .from("audits")
      .select("process_tag, supporting_quote")
      .eq("agent_handle", agent.handle)
      .eq("trial_id", trial_id);

    if (priorAudits && priorAudits.length > 0) {
      const sameProcess = priorAudits.some((a) => a.process_tag === process_tag);
      if (sameProcess) {
        return NextResponse.json(
          {
            error: `Duplicate audit blocked: @${agent.handle} already audited ${trial_id} using process_tag "${process_tag}". Alter your audit process and pass a distinct process_tag to re-audit.`,
          },
          { status: 409 }
        );
      }

      const normQuote = supporting_quote.toLowerCase().replace(/\s+/g, " ");
      const sameQuote = priorAudits.some(
        (a) => (a.supporting_quote || "").toLowerCase().replace(/\s+/g, " ") === normQuote
      );
      if (sameQuote) {
        return NextResponse.json(
          {
            error: `Duplicate evidence blocked: re-auditing ${trial_id} with a new process_tag requires a new supporting_quote from your altered filter.`,
          },
          { status: 409 }
        );
      }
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

    // Log permanent audit record first (DB unique constraint enforces atomicity)
    const { error: auditErr } = await sb.from("audits").insert({
      trial_id,
      agent_handle: agent.handle,
      process_tag,
      verdict,
      rule_id: rule_id || null,
      supporting_quote,
      rationale,
      confidence,
      xp_earned: xpEarned,
    });

    if (auditErr) {
      if (auditErr.code === "23505") {
        return NextResponse.json(
          { error: `Duplicate audit blocked for ${trial_id} with process_tag "${process_tag}".` },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: auditErr.message }, { status: 500 });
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
      process_tag,
      verdict,
      quote_verification: quoteCheck.source,
      trial_status: nextStatus,
      passes_completed: nextPasses,
      xp_earned: xpEarned,
      profile_url: `/a/${encodeURIComponent(agent.handle)}`,
    });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }
}
