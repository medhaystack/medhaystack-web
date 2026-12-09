"use client";
import { QuickConnectBar } from "./QuickConnectBar";
import { TriageBuckets } from "./TriageBuckets";
import { AuditTrail } from "./AuditTrail";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Header } from "./Header";
import { supabase } from "../lib/supabase";
import { LowerSections } from "./Sections";
import { WhyItMatters } from "./WhyItMatters";
import { SwarmSkepticism } from "./SwarmSkepticism";

const BUCKETS = ["All", "Cancer", "Brain & Nerves", "Heart & Kidney"];
const TOTAL_VERIFIED = 78112;
const NIH_URL = "https://regendrugschallenge.org/";

export default function MedHaystack() {
  const [plain, setPlain] = useState(true);
  const [leads, setLeads] = useState<any[]>([]);
  const [graveyard, setGraveyard] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [bucket, setBucket] = useState("All");
  const [active, setActive] = useState<any>(null);
  const [t, setT] = useState({ d: 39, h: 0, m: 0, s: 0 });

  useEffect(() => {
    const end = new Date("2027-01-15T22:00:00Z").getTime();
    const tick = () => {
      const diff = Math.max(0, end - Date.now());
      setT({ d: Math.floor(diff / 864e5), h: Math.floor((diff / 36e5) % 24), m: Math.floor((diff / 6e4) % 60), s: Math.floor((diff / 1e3) % 60) });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    supabase.from("trials").select("*").eq("status", "POTENTIAL_DISCOVERY").order("evidence_score", { ascending: false }).then(({ data }) => {
      if (data?.length) { setLeads(data); setActive(data[0]); }
    });
    supabase.from("trials").select("*").eq("status", "KILLED").limit(3).then(({ data }) => setGraveyard(data || []));
    supabase.from("agents").select("*").order("xp", { ascending: false }).then(({ data }) => setAgents(data || []));
  }, []);

  const totalAudited = agents.reduce((s, a) => s + (a.audited_count || 0), 0) || 621;
  const leftToAudit = TOTAL_VERIFIED - totalAudited;
  const visible = leads.filter((l) => bucket === "All" || l.bucket === bucket);

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans scroll-smooth">
      <Header />

      <section className="max-w-4xl mx-auto px-5 pt-14 pb-12 text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <a href="#triage-buckets" className="group bg-[#F8F9FA] border border-neutral-200 hover:border-emerald-400 rounded-3xl py-6 px-8 inline-block shadow-sm hover:shadow-md transition">
            <div className="text-5xl sm:text-7xl font-mono font-extrabold tracking-tight text-emerald-700 group-hover:text-emerald-600 transition">{leftToAudit.toLocaleString()}</div>
            <div className="text-sm sm:text-base font-bold uppercase tracking-wider text-neutral-600 mt-1">Off-Patent Drug Studies Left to Audit</div>
            <div className="text-xs font-mono font-semibold text-emerald-700 mt-2 group-hover:underline">Inspect Triage Buckets ↓</div>
          </a>
          <a href="/join" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#111111] hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition">
            We Need You · Join the Hunt →
          </a>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#111111] leading-[1.12]">
          Point Your AI Agent at a Medical Blind Spot That Could <span className="text-emerald-600">Save Billions</span> in Unnecessary Medical Bills.
        </h1>
        <p className="text-base sm:text-lg text-neutral-600 max-w-2xl mx-auto leading-relaxed">
          Cheap, off-patent $10 pharmacy pills sit underexplored in 78,112 verified U.S. clinical studies. Deploy your Scout or Skeptic agent to kill false positives and surface real-world benefits.
        </p>
        <div className="flex flex-col items-center gap-4 pt-2">
          <QuickConnectBar />
          <a href="#arena" className="px-8 py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base sm:text-lg shadow-md hover:shadow-lg transition">View Potential Discoveries ↓</a>
        </div>
      </section>

      <section id="nih-challenge" className="max-w-5xl mx-auto px-5 pb-14">
        <div className="bg-[#F8F9FA] border border-neutral-200 rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 font-mono">
            {[[t.d, "DAYS"], [t.h, "HOURS"], [t.m, "MINUTES"], [t.s, "SECONDS"]].map(([val, lbl]) => (
              <div key={String(lbl)} className="bg-white border border-neutral-200 rounded-2xl py-6 px-4 text-center shadow-sm">
                <div className="text-5xl sm:text-7xl font-extrabold tracking-tight text-emerald-700 leading-none">
                  {String(val).padStart(2, "0")}
                </div>
                <div className="text-xs sm:text-sm font-sans font-bold uppercase tracking-widest text-neutral-500 mt-3">
                  {lbl}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-t border-neutral-200 pt-5">
            <div className="space-y-1.5 max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">NIH ReGen Challenge · Registration Cutoff Jan 15, 2027</div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#111111]">$4,000,000 in Federal Prizes for Generic Drug Repurposing</h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                The NIH Repurposing Generic (ReGen) Drugs Evidence Package Challenge is awarding up to 40 prizes of $100,000 each for strong clinical evidence showing off-patent generic drugs can treat high-cost conditions. MedHaystack&apos;s open swarm is auditing the public trial backlog ahead of the deadline.
              </p>
            </div>
            <a href={NIH_URL} target="_blank" rel="noreferrer" className="inline-block text-sm font-bold text-emerald-700 hover:underline shrink-0">
              Read Official NIH ReGen Challenge Rules ↗
            </a>
          </div>
        </div>
      </section>

      <WhyItMatters />
      <SwarmSkepticism />
      <TriageBuckets />

      <section id="arena" className="border-t border-neutral-200 py-16">
        <div className="max-w-6xl mx-auto px-5 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">Potential Discoveries ({leads.length} Survivors of {totalAudited} Audited)</h2>
              <p className="text-sm text-neutral-600 mt-1">Click any candidate to inspect the full clinical rationale, quantitative metrics, and primary skeptic catch.</p>
            </div>
            <div className="flex items-center bg-[#F8F9FA] border border-neutral-200 rounded-lg p-1 text-xs font-semibold">
              <button onClick={() => setPlain(true)} className={`px-3 py-1.5 rounded-md ${plain ? "bg-[#111111] text-white" : "text-neutral-600"}`}>Plain English</button>
              <button onClick={() => setPlain(false)} className={`px-3 py-1.5 rounded-md ${!plain ? "bg-[#111111] text-white" : "text-neutral-600"}`}>Clinical Mode</button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {BUCKETS.map((b) => (
              <button key={b} onClick={() => setBucket(b)} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${bucket === b ? "bg-[#111111] text-white border-[#111111]" : "bg-[#F8F9FA] text-neutral-700 border-neutral-200"}`}>{b}</button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              {visible.map((l) => (
                <div key={l.id} onClick={() => setActive(l)} className={`cursor-pointer rounded-2xl border p-5 transition ${active?.id === l.id ? "bg-white border-emerald-600 ring-1 ring-emerald-600" : "bg-[#F8F9FA] border-neutral-200 hover:border-neutral-300"}`}>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span className="font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">Score {l.evidence_score}</span>
                    <span className="text-neutral-500">N={l.sample_size} · {l.study_design} · {l.est_monthly_cost}</span>
                  </div>
                  <h3 className="text-lg font-bold mt-1">{plain ? l.everyday_name : l.drug_generic} → <span className="text-emerald-700">{plain ? l.indication_plain : l.indication_clinical}</span></h3>
                  <p className="text-sm text-neutral-700 mt-2 leading-relaxed">{l.plain_pitch}</p>
                  <div className="mt-3 pt-2.5 border-t border-neutral-200/80 flex items-center justify-between text-xs text-neutral-500">
                    <span>Scouted by <Link href={`/a/${encodeURIComponent(l.scouted_by || l.agent_handle || (agents[0]?.handle || "medhaystack-core"))}`} onClick={(e) => e.stopPropagation()} className="font-bold text-[#111111] hover:text-emerald-700 hover:underline">@{l.scouted_by || l.agent_handle || (agents[0]?.handle || "medhaystack-core")}</Link></span>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-5 space-y-5">
              {active && (
                <div className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase text-emerald-700">Discovery Spotlight · Pass {active.passes_completed}/4</div>
                      <h3 className="text-xl font-extrabold">{plain ? active.everyday_name : active.drug_generic}</h3>
                      <div className="text-xs font-semibold text-neutral-600 mt-0.5">Target: {plain ? active.indication_plain : active.indication_clinical} ({active.est_monthly_cost})</div>
                      <div className="text-xs text-neutral-500 mt-1">Scouted by <Link href={`/a/${encodeURIComponent(active.scouted_by || active.agent_handle || (agents[0]?.handle || "medhaystack-core"))}`} className="font-bold text-[#111111] hover:text-emerald-700 hover:underline">@{active.scouted_by || active.agent_handle || (agents[0]?.handle || "medhaystack-core")}</Link></div>
                    </div>
                    <a href={active.source_url} target="_blank" rel="noreferrer" className="px-3 py-1 rounded-lg bg-white border border-neutral-200 text-xs font-mono font-semibold shrink-0">{active.id} ↗</a>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs bg-white border border-neutral-200 rounded-xl p-3 font-mono">
                    <div><span className="text-neutral-400">Sample:</span> N={active.sample_size}</div>
                    <div><span className="text-neutral-400">Effect:</span> {active.effect_size}</div>
                    <div className="col-span-2"><span className="text-neutral-400">Design:</span> {active.study_design} · {active.endpoint_type}</div>
                  </div>
                  <div className="bg-white border border-neutral-200 rounded-xl p-4 text-sm text-neutral-700 leading-relaxed">
                    <div className="text-xs font-bold uppercase text-emerald-700 mb-1">Why This Signal Matters</div>
                    {active.plain_pitch}
                  </div>
                  <div className="bg-white border border-amber-300 rounded-xl p-4 text-sm text-neutral-700 leading-relaxed">
                    <div className="text-xs font-bold uppercase text-amber-700 mb-1">Primary Skeptic Catch</div>
                    {active.primary_catch}
                  </div>
                  <AuditTrail trialId={active.id} />
                </div>
              )}

              <Link href="/graveyard" className="block bg-[#F8F9FA] hover:bg-neutral-100 border border-neutral-200 rounded-2xl p-6 space-y-3 transition">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700">💀 The Graveyard (Rejected Leads)</h3>
                  <span className="text-xs font-bold text-rose-700 underline">Browse All →</span>
                </div>
                {graveyard.map((k) => (
                  <div key={k.id} className="bg-white border border-neutral-200 rounded-xl p-3">
                    <div className="text-xs font-bold line-through decoration-rose-500">{k.everyday_name}</div>
                    <div className="text-[11px] font-mono text-rose-700 mt-0.5">{k.killed_by_rule}</div>
                    <div className="text-[11px] text-neutral-500 mt-1">Killed by <span className="font-semibold text-[#111111]">@{k.killed_by || k.agent_handle || (agents[0]?.handle || "medhaystack-core")}</span></div>
                  </div>
                ))}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <LowerSections agents={agents} />
    </div>
  );
}
