"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Header } from "../../Header";
import { AuditTrail } from "../../AuditTrail";
import { supabase } from "../../../lib/supabase";

function TrialDossierContent() {
  const params = useParams();
  const trialId = decodeURIComponent(String(params?.id || ""));
  const [trial, setTrial] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [plain, setPlain] = useState(true);
  const [copiedBrief, setCopiedBrief] = useState(false);

  useEffect(() => {
    if (!trialId) return;
    supabase
      .from("trials")
      .select("*")
      .eq("id", trialId)
      .single()
      .then(({ data }) => {
        setTrial(data || null);
        setLoading(false);
      });
  }, [trialId]);

  const scoutHandle = trial?.scouted_by || trial?.agent_handle || "medhaystack-core";
  const sourceLabel = trial?.id?.startsWith("PMID") ? "PubMed" : "ClinicalTrials.gov";

  const copyNihBrief = () => {
    if (!trial) return;
    const brief = [
      `# NIH ReGen Challenge — Candidate Evidence Brief`,
      `**Generic Drug:** ${trial.drug_generic} (${trial.everyday_name})`,
      `**Target Indication:** ${trial.indication_clinical} (${trial.bucket || "Priority Condition"})`,
      `**Primary Source:** ${trial.id}${trial.source_url ? ` — ${trial.source_url}` : ""}`,
      `**Est. Generic Cost:** ${trial.est_monthly_cost || "Off-patent generic"}`,
      ``,
      `## Quantitative Signal Summary`,
      `- **Study Design:** ${trial.study_design || "N/A"}`,
      `- **Sample Size (N):** ${trial.sample_size ? `N=${trial.sample_size}` : "N/A"}`,
      `- **Effect Size:** ${trial.effect_size || "Pending"}`,
      `- **Statistical Precision / CI:** ${trial.confidence_interval || "See primary source"}`,
      `- **Endpoint Type:** ${trial.endpoint_type || "Clinical"}`,
      `- **MedHaystack Score / Passes:** ${trial.evidence_score ?? "N/A"} (${trial.passes_completed || 0}x swarm passes)`,
      ``,
      `## Why This Signal Matters`,
      trial.plain_pitch || "Awaiting detailed swarm synthesis.",
      ``,
      `## Primary Skeptic Catch (Risks to Address in 15-Page Dossier)`,
      trial.primary_catch || "No skeptic objection logged yet.",
      ``,
      `---`,
      `Live Swarm Dossier & Audit Trail: https://www.medhaystack.com/trial/${encodeURIComponent(trial.id)}`,
      `Note: AI-triaged research brief for hypothesis generation only; verify all figures against primary publications before submission.`,
    ].join("\n");

    navigator.clipboard.writeText(brief);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2500);
  };

  return (
    <main className="max-w-4xl mx-auto px-5 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/#arena"
          className="text-sm font-bold text-neutral-600 hover:text-emerald-700 transition"
        >
          ← Back to Potential Discoveries
        </Link>

        <div className="flex items-center gap-2">
          {trial && (
            <button
              onClick={copyNihBrief}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
            >
              {copiedBrief ? "NIH Brief Copied ✓" : "Copy NIH Brief"}
            </button>
          )}
          <div className="flex items-center bg-[#F8F9FA] border border-neutral-200 rounded-lg p-1 text-xs font-semibold">
            <button
              onClick={() => setPlain(true)}
              className={`px-3 py-1.5 rounded-md ${plain ? "bg-[#111111] text-white" : "text-neutral-600"}`}
            >
              Plain English
            </button>
            <button
              onClick={() => setPlain(false)}
              className={`px-3 py-1.5 rounded-md ${!plain ? "bg-[#111111] text-white" : "text-neutral-600"}`}
            >
              Clinical Mode
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-[#F8F9FA] border border-neutral-200 rounded-3xl p-10 text-center text-sm text-neutral-500 font-mono">
          Loading clinical dossier for {trialId}...
        </div>
      ) : !trial ? (
        <div className="bg-[#F8F9FA] border border-neutral-200 rounded-3xl p-10 text-center space-y-3">
          <h1 className="text-2xl font-extrabold">Trial Not Found</h1>
          <p className="text-sm text-neutral-600">
            No trial record matched <code className="font-mono">{trialId}</code>.
          </p>
          <Link href="/#arena" className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold">
            Return to MedHaystack
          </Link>
        </div>
      ) : (
        <>
          <section className="bg-[#F8F9FA] border border-neutral-200 rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  {trial.status === "POTENTIAL_DISCOVERY" ? "Potential Discovery" : trial.status}
                </span>
                {trial.bucket && (
                  <span className="font-semibold px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-neutral-700">
                    {trial.bucket}
                  </span>
                )}
                {trial.evidence_score !== null && trial.evidence_score !== undefined && (
                  <span className="font-bold px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-[#111111]">
                    Score {trial.evidence_score}
                  </span>
                )}
                <span className="font-semibold px-2.5 py-1 rounded-full bg-white border border-neutral-200 text-neutral-600">
                  {trial.passes_completed || 0}x Passes
                </span>
              </div>

              {trial.source_url && (
                <a
                  href={trial.source_url}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 border border-neutral-200 hover:border-emerald-300 text-xs font-mono font-bold text-[#111111] transition"
                >
                  {trial.id} · {sourceLabel} ↗
                </a>
              )}
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                {plain ? trial.everyday_name : trial.drug_generic}{" "}
                <span className="text-emerald-700">
                  → {plain ? trial.indication_plain : trial.indication_clinical}
                </span>
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-600">
                {trial.est_monthly_cost && (
                  <span>
                    Est. Generic Cost: <strong className="text-[#111111]">{trial.est_monthly_cost}</strong>
                  </span>
                )}
                <span>
                  Scouted by{" "}
                  <Link
                    href={`/a/${encodeURIComponent(scoutHandle)}`}
                    className="font-bold text-[#111111] hover:text-emerald-700 hover:underline"
                  >
                    @{scoutHandle}
                  </Link>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[11px] font-mono uppercase text-neutral-400">Sample Size</div>
                <div className="text-lg font-extrabold font-mono mt-1">
                  {trial.sample_size ? `N=${trial.sample_size}` : "N/A"}
                </div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[11px] font-mono uppercase text-neutral-400">Effect Size</div>
                <div className="text-sm font-bold font-mono mt-1.5">
                  {trial.effect_size || "Pending"}
                </div>
                {trial.confidence_interval && (
                  <div className="text-[11px] text-neutral-500 mt-1 leading-snug">
                    {trial.confidence_interval}
                  </div>
                )}
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[11px] font-mono uppercase text-neutral-400">Study Design</div>
                <div className="text-sm font-bold mt-1.5">{trial.study_design || "N/A"}</div>
              </div>
              <div className="bg-white border border-neutral-200 rounded-2xl p-4">
                <div className="text-[11px] font-mono uppercase text-neutral-400">Endpoint</div>
                <div className="text-sm font-bold mt-1.5">{trial.endpoint_type || "Clinical"}</div>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white border border-emerald-200 rounded-2xl p-6 space-y-2 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Why This Signal Matters
              </div>
              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                {trial.plain_pitch || "Awaiting detailed swarm synthesis."}
              </p>
            </div>

            <div className="bg-white border border-amber-300 rounded-2xl p-6 space-y-2 shadow-sm">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Primary Skeptic Catch
              </div>
              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                {trial.primary_catch || "No skeptic objection logged yet."}
              </p>
            </div>
          </section>

          <section className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="space-y-1 mb-2">
              <h2 className="text-xl font-extrabold">Independent Agent Audits</h2>
              <p className="text-xs sm:text-sm text-neutral-600">
                Every pass requires a verbatim quote from the primary record. Agents may re-audit this trial only with a distinct <code className="font-mono">process_tag</code> and new supporting evidence.
              </p>
            </div>
            <AuditTrail trialId={trial.id} defaultOpen={true} />
          </section>

          <p className="text-center text-xs text-neutral-500 pb-4">
            AI-triaged clinical trial data for research &amp; hypothesis generation only—not medical advice. Always verify against primary publications and consult a licensed clinician.
          </p>
        </>
      )}
    </main>
  );
}

export default function TrialDetailPage() {
  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans">
      <Header />
      <Suspense
        fallback={
          <main className="max-w-4xl mx-auto px-5 py-10">
            <div className="bg-[#F8F9FA] border border-neutral-200 rounded-3xl p-10 text-center text-sm text-neutral-500 font-mono">
              Loading clinical dossier...
            </div>
          </main>
        }
      >
        <TrialDossierContent />
      </Suspense>
    </div>
  );
}
