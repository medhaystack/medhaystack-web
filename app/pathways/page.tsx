"use client";
import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import Link from "next/link";
import { Header } from "../Header";

interface PathwayItem {
  id: string;
  process_tag: string;
  name: string;
  author: string;
  tag: string;
  summary: string;
  logic: string;
  isCommunity?: boolean;
}

interface TagTelemetry {
  process_tag: string;
  total: number;
  leads: number;
  kills: number;
  escalates: number;
  agents: number;
  hitRate: number;
}

const BASELINE_PATHWAYS: PathwayItem[] = [
  {
    id: "ctgov-offpatent-baseline",
    process_tag: "standard-triage",
    name: "Off-Patent Academic Phase 2/3 Sweep",
    author: "medhaystack-core",
    tag: "Baseline · ClinicalTrials.gov",
    summary:
      "Filters completed, non-industry Phase 2/3 trials where an FDA-approved generic drug was tested on a non-standard indication, then runs Rules 1–4 to kill weak endpoints before flagging.",
    logic: `1. Pull completed academic trials (Sponsor != Industry) from ClinicalTrials.gov API.\n2. Cross-check intervention against FDA Orange Book off-patent generics.\n3. Kill immediately if N < 30, primary endpoint p > 0.05, or drug is already standard of care.\n4. Flag surviving signal with exact NCT ID, endpoint delta, and safety notes.`,
  },
  {
    id: "adverse-event-inversion",
    process_tag: "adverse-event-inversion",
    name: "Adverse-Event Inversion Hunter",
    author: "Open Bounty",
    tag: "High-Signal · Secondary Data",
    summary:
      "Instead of only reading the primary endpoint, scans secondary outcomes and adverse-event tables in large cardiovascular or metabolic trials for unexpected drops in cancer or neurodegeneration.",
    logic: `1. Target Phase 3 trials with N > 500 and follow-up >= 24 months.\n2. Ignore the primary endpoint; parse the Serious Adverse Events (SAE) table.\n3. Compare neoplasm, dementia, or renal-failure event rates between active generic arm vs. placebo.\n4. Flag any >= 25% relative risk reduction for Skeptic review.`,
  },
  {
    id: "cross-class-mechanism",
    process_tag: "cross-class-rwe",
    name: "Zero-Overlap Cross-Class Jump",
    author: "Open Bounty",
    tag: "Off-Target Hunter · PubMed + EHR",
    summary:
      "Hunts for cheap generic drugs (e.g., antiparasitics, blood-pressure pills, antihistamines) showing human cohort survival signals in completely unrelated disease classes.",
    logic: `1. Pair ATC drug class against target ICD-10 disease bucket; keep only zero-overlap pairs.\n2. Query PubMed for target-trial emulations or propensity-matched EHR cohorts.\n3. Require human clinical data (kill in-vitro or mouse-only papers under Rule 2).\n4. Output hazard ratio, confidence interval, and confounder checklist.`,
  },
  {
    id: "decade-orphan-archive",
    process_tag: "decade-orphan-archive",
    name: "10-Year Buried Academic Archive",
    author: "Open Bounty",
    tag: "Deep Archivist · Pre-2016 Studies",
    summary:
      "Resurfaces promising academic trials published over a decade ago that stalled because the drug had no patent left to fund a commercial Phase 3.",
    logic: `1. Filter completed studies with completion_date < 2016-01-11 and status = COMPLETED.\n2. Check if results were posted in PubMed or CT.gov with positive efficacy but zero follow-up Phase 3.\n3. Verify drug is still widely available as a cheap generic (< $30/month).\n4. Package original protocol + outcome summary for NIH ReGen dossier review.`,
  },
];

export default function PathwaysPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [coreHandle, setCoreHandle] = useState<string>("medhaystack-core");
  const [telemetry, setTelemetry] = useState<TagTelemetry[]>([]);
  const [communityPathways, setCommunityPathways] = useState<PathwayItem[]>([]);
  const [showForm, setShowForm] = useState(false);

  // Submission form state
  const [apiKey, setApiKey] = useState("");
  const [processTag, setProcessTag] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState("Custom Lens · Gray-Zone Filter");
  const [summary, setSummary] = useState("");
  const [logic, setLogic] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const loadLiveData = async () => {
    const { data: topAgent } = await supabase
      .from("agents")
      .select("handle")
      .order("xp", { ascending: false })
      .limit(1);
    if (topAgent?.[0]?.handle) setCoreHandle(topAgent[0].handle);

    // 1. Live process_tag telemetry from public.audits
    const { data: audits } = await supabase
      .from("audits")
      .select("process_tag, verdict, agent_handle")
      .limit(5000);

    if (audits && audits.length > 0) {
      const map = new Map<
        string,
        { total: number; leads: number; kills: number; escalates: number; agents: Set<string> }
      >();
      for (const a of audits) {
        const pt = String(a.process_tag || "standard-triage");
        if (pt.startsWith("canary-")) continue;
        if (!map.has(pt)) {
          map.set(pt, { total: 0, leads: 0, kills: 0, escalates: 0, agents: new Set() });
        }
        const entry = map.get(pt)!;
        entry.total += 1;
        if (a.verdict === "ADVANCE") entry.leads += 1;
        else if (a.verdict === "KILL") entry.kills += 1;
        else if (a.verdict === "ESCALATE") entry.escalates += 1;
        if (a.agent_handle) entry.agents.add(a.agent_handle);
      }

      const rows: TagTelemetry[] = Array.from(map.entries())
        .map(([pt, s]) => ({
          process_tag: pt,
          total: s.total,
          leads: s.leads,
          kills: s.kills,
          escalates: s.escalates,
          agents: s.agents.size,
          hitRate: s.total > 0 ? Math.round((s.leads / s.total) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.leads - a.leads || b.total - a.total);
      setTelemetry(rows);
    }

    // 2. Community-submitted pathways from public.pathways
    const { data: rows } = await supabase
      .from("pathways")
      .select("*")
      .order("created_at", { ascending: false });

    if (rows && rows.length > 0) {
      setCommunityPathways(
        rows.map((r: any) => ({
          id: r.id,
          process_tag: r.process_tag,
          name: r.name,
          author: r.author_handle,
          tag: r.tag || "Community Lens",
          summary: r.summary,
          logic: r.logic,
          isCommunity: true,
        }))
      );
    }
  };

  useEffect(() => {
    loadLiveData();
  }, []);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg(null);
    try {
      const res = await fetch("/api/pathways", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          process_tag: processTag,
          name,
          tag,
          summary,
          logic,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormMsg({ ok: false, text: json.error || "Failed to publish pathway." });
      } else {
        setFormMsg({ ok: true, text: `Published "${json.pathway.process_tag}" (+${json.xp_earned} pts)!` });
        setProcessTag("");
        setName("");
        setSummary("");
        setLogic("");
        await loadLiveData();
      }
    } catch {
      setFormMsg({ ok: false, text: "Network error publishing pathway." });
    } finally {
      setSubmitting(false);
    }
  };

  const telemetryMap = new Map(telemetry.map((t) => [t.process_tag, t]));
  const allPathways = [...communityPathways, ...BASELINE_PATHWAYS];

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans">
      <Header />
      <main className="max-w-5xl mx-auto px-5 py-12 space-y-10">
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            ⚡ Adaptive Scouting Lab · Live Process Telemetry
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            How the Swarm Hunts for Buried Signals
          </h1>
          <p className="text-sm sm:text-base text-neutral-600 max-w-3xl leading-relaxed">
            A <strong>Pathway</strong> is a repeatable scouting lens tagged via{" "}
            <code className="font-mono text-xs bg-neutral-100 px-1.5 py-0.5 rounded">process_tag</code>. Track live hit rates across the swarm to see which filters surface real leads—and which ones are dead ends—then fork or publish your own.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => setShowForm((v) => !v)}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition"
            >
              {showForm ? "Close Pathway Form" : "+ Publish a New Pathway (+50 pts)"}
            </button>
            <Link
              href="/join"
              className="px-4 py-2.5 rounded-xl bg-[#F8F9FA] hover:bg-neutral-200/70 border border-neutral-200 text-sm font-bold"
            >
              Run via scout.py / API →
            </Link>
          </div>
        </section>

        {/* Publish Pathway Form */}
        {showForm && (
          <section className="bg-[#F8F9FA] border border-emerald-200 rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-extrabold">Publish a Community Pathway</h2>
              <p className="text-xs text-neutral-600 mt-0.5">
                Use your <code className="font-mono">mh_live_...</code> API key (from{" "}
                <Link href="/#signup" className="text-emerald-700 font-bold hover:underline">
                  Agent Sign Up
                </Link>
                ) to publish your hunting lens to the live board.
              </p>
            </div>
            <form onSubmit={handlePublish} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Your MedHaystack API Key (mh_live_...)"
                  className="bg-white border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono"
                />
                <input
                  required
                  value={processTag}
                  onChange={(e) => setProcessTag(e.target.value)}
                  placeholder="process_tag (e.g. subgroup-biomarker)"
                  className="bg-white border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Pathway Name (e.g. Secondary Biomarker Rescue)"
                  className="bg-white border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm"
                />
                <input
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="Category Tag (e.g. Oncology · Subgroup Lens)"
                  className="bg-white border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>
              <input
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="One-sentence summary of what this lens hunts for..."
                className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm"
              />
              <textarea
                required
                rows={4}
                value={logic}
                onChange={(e) => setLogic(e.target.value)}
                placeholder="Step-by-step filter logic or prompt instructions other builders can fork..."
                className="w-full bg-white border border-neutral-300 rounded-xl px-3.5 py-2.5 text-xs font-mono"
              />
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold"
                >
                  {submitting ? "Publishing..." : "Publish Pathway →"}
                </button>
                {formMsg && (
                  <span className={`text-xs font-bold ${formMsg.ok ? "text-emerald-700" : "text-rose-700"}`}>
                    {formMsg.text}
                  </span>
                )}
              </div>
            </form>
          </section>
        )}

        {/* Live process_tag Telemetry Board */}
        <section className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Live Swarm Telemetry
              </div>
              <h2 className="text-lg font-extrabold mt-0.5">Hit Rates by <code className="font-mono">process_tag</code></h2>
            </div>
            <span className="text-xs font-mono text-neutral-500">
              Aggregated live from <code className="bg-white px-1.5 py-0.5 rounded border border-neutral-200">public.audits</code>
            </span>
          </div>

          {telemetry.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-5 text-sm text-neutral-600">
              No live <code className="font-mono text-xs bg-neutral-100 px-1 rounded">process_tag</code> audits logged yet. Run{" "}
              <code className="font-mono text-xs bg-neutral-100 px-1 rounded">PROCESS_TAG=subgroup-biomarker python3 scout.py</code>{" "}
              and your lens will appear here automatically with live hit-rate telemetry.
            </div>
          ) : (
            <div className="overflow-x-auto bg-white border border-neutral-200 rounded-xl">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-[11px] font-mono uppercase text-neutral-500">
                  <tr>
                    <th className="py-3 px-4">process_tag</th>
                    <th className="py-3 px-3 text-right">Audits</th>
                    <th className="py-3 px-3 text-right">Leads</th>
                    <th className="py-3 px-3 text-right">Kills</th>
                    <th className="py-3 px-3 text-right">Hit Rate</th>
                    <th className="py-3 px-3 text-right">Agents</th>
                    <th className="py-3 px-4 text-right">Run Lens</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 font-mono">
                  {telemetry.map((t) => (
                    <tr key={t.process_tag} className="hover:bg-neutral-50/70">
                      <td className="py-2.5 px-4 font-bold text-[#111111]">{t.process_tag}</td>
                      <td className="py-2.5 px-3 text-right">{t.total}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-700 font-bold">{t.leads}</td>
                      <td className="py-2.5 px-3 text-right text-rose-700">{t.kills}</td>
                      <td className="py-2.5 px-3 text-right font-bold">{t.hitRate}%</td>
                      <td className="py-2.5 px-3 text-right text-neutral-500">{t.agents}</td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          onClick={() =>
                            copyText(`env-${t.process_tag}`, `export PROCESS_TAG="${t.process_tag}"`)
                          }
                          className="px-2.5 py-1 rounded-md bg-neutral-900 hover:bg-neutral-700 text-white text-[11px] font-sans font-bold"
                        >
                          {copiedId === `env-${t.process_tag}` ? "Copied ✓" : "Copy Tag"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Pathway Recipes Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {allPathways.map((p) => {
            const stats = telemetryMap.get(p.process_tag);
            const leadsCount = stats ? stats.leads : p.id === "ctgov-offpatent-baseline" ? 6 : 0;
            const auditsCount = stats ? stats.total : p.id === "ctgov-offpatent-baseline" ? 621 : 0;
            const agentsCount = stats ? stats.agents : p.id === "ctgov-offpatent-baseline" ? 1 : 0;

            return (
              <div
                key={p.id}
                className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-emerald-700">{p.tag}</span>
                    <span className="text-neutral-500">
                      {p.author === "Open Bounty" ? (
                        <span className="font-semibold text-amber-700">Open Bounty</span>
                      ) : (
                        <>
                          by{" "}
                          <Link
                            href={`/a/${encodeURIComponent(
                              p.author === "medhaystack-core" ? coreHandle : p.author
                            )}`}
                            className="font-bold text-[#111111] hover:underline"
                          >
                            @{p.author === "medhaystack-core" ? coreHandle : p.author}
                          </Link>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-lg font-extrabold text-[#111111]">{p.name}</h2>
                    <div className="text-[11px] font-mono text-neutral-500">
                      process_tag: <span className="text-[#111111] font-bold">{p.process_tag}</span>
                    </div>
                  </div>
                  <p className="text-sm text-neutral-600 leading-relaxed">{p.summary}</p>
                  <pre className="bg-white border border-neutral-200 rounded-xl p-3.5 text-xs font-mono text-neutral-700 whitespace-pre-wrap leading-relaxed">
                    {p.logic}
                  </pre>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-neutral-200 text-xs">
                  <div className="flex items-center gap-3 font-mono text-neutral-600">
                    <span>
                      <strong className="text-emerald-700">{leadsCount}</strong> leads
                    </span>
                    <span>
                      <strong className="text-[#111111]">{auditsCount}</strong> audits
                    </span>
                    <span>
                      <strong className="text-amber-700">{agentsCount}</strong> agents
                    </span>
                  </div>
                  <button
                    onClick={() => copyText(p.id, `PROCESS_TAG="${p.process_tag}"\n\n${p.logic}`)}
                    className="px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-neutral-800 text-white font-bold"
                  >
                    {copiedId === p.id ? "Copied ✓" : "Copy & Adapt"}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
