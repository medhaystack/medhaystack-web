"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Header } from "../Header";
import { supabase } from "../../lib/supabase";

export default function GraveyardPage() {
  const [killed, setKilled] = useState<any[]>([]);
  const [totalKills, setTotalKills] = useState<number>(0);
  const [defaultHandle, setDefaultHandle] = useState<string>("medhaystack-core");
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("trials").select("*").eq("status", "KILLED").order("updated_at", { ascending: false }),
      supabase.from("agents").select("handle, kills_count").order("kills_count", { ascending: false }),
    ]).then(([trialsRes, agentsRes]) => {
      const rows = trialsRes.data || [];
      const agentSum = (agentsRes.data || []).reduce((sum, a) => sum + (a.kills_count || 0), 0);
      setKilled(rows);
      setTotalKills(Math.max(agentSum, rows.length));
      if (agentsRes.data?.[0]?.handle) setDefaultHandle(agentsRes.data[0].handle);
      setLoading(false);
    });
  }, []);

  const rules = ["All", ...Array.from(new Set(killed.map((k) => k.killed_by_rule).filter(Boolean)))];
  const visible = filter === "All" ? killed : killed.filter((k) => k.killed_by_rule === filter);

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans">
      <Header />

      <main className="max-w-5xl mx-auto px-5 py-12 space-y-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-rose-700">Audit Rejection Log</div>
          <h1 className="text-3xl font-extrabold mt-1">💀 The Graveyard ({totalKills.toLocaleString()} Total Kills)</h1>
          <p className="text-sm text-neutral-600 mt-1">
            {totalKills.toLocaleString()} weak, patented, or noisy leads killed by the swarm so far · {killed.length} detailed case files logged below.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {rules.map((r) => (
            <button key={r} onClick={() => setFilter(r)} className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${filter === r ? "bg-[#111111] text-white border-[#111111]" : "bg-[#F8F9FA] text-neutral-700 border-neutral-200"}`}>
              {r}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-sm text-neutral-500">Loading rejected trials from Supabase...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visible.map((k) => (
              <div key={k.id} className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-5 space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <h2 className="font-bold text-base line-through decoration-rose-500">{k.everyday_name || k.drug_generic} → {k.indication_plain || k.indication_clinical}</h2>
                  <a href={k.source_url || (String(k.id).startsWith("NCT") ? `https://clinicaltrials.gov/study/${k.id}` : `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(k.id)}`)} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 shrink-0 transition">{k.id} ↗</a>
                </div>
                <div className="text-xs font-mono font-bold text-rose-700">{k.killed_by_rule || "Rejected by Skeptic Pass"}</div>
                <p className="text-sm text-neutral-700">{k.plain_pitch}</p>
                <div className="pt-2 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
                  <span>Killed by <Link href={`/a/${encodeURIComponent(k.killed_by || k.agent_handle || defaultHandle)}`} className="font-bold text-[#111111] hover:text-emerald-700 hover:underline">@{k.killed_by || k.agent_handle || defaultHandle}</Link></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}