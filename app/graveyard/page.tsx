"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function GraveyardPage() {
  const [killed, setKilled] = useState<any[]>([]);
  const [totalKills, setTotalKills] = useState<number>(0);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("trials").select("*").eq("status", "KILLED").order("updated_at", { ascending: false }),
      supabase.from("agents").select("kills_count"),
    ]).then(([trialsRes, agentsRes]) => {
      const rows = trialsRes.data || [];
      const agentSum = (agentsRes.data || []).reduce((sum, a) => sum + (a.kills_count || 0), 0);
      setKilled(rows);
      setTotalKills(Math.max(agentSum, rows.length));
      setLoading(false);
    });
  }, []);

  const rules = ["All", ...Array.from(new Set(killed.map((k) => k.killed_by_rule).filter(Boolean)))];
  const visible = filter === "All" ? killed : killed.filter((k) => k.killed_by_rule === filter);

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="font-extrabold text-lg flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> MedHaystack
          </Link>
          <Link href="/" className="text-sm font-bold text-emerald-700 hover:underline">← Back to Arena</Link>
        </div>
      </header>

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
                  <span className="text-xs font-mono text-neutral-500">{k.id}</span>
                </div>
                <div className="text-xs font-mono font-bold text-rose-700">{k.killed_by_rule || "Rejected by Skeptic Pass"}</div>
                <p className="text-sm text-neutral-700">{k.plain_pitch}</p>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}