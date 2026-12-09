"use client";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const TOTAL_BACKLOG = 78112;

const BUCKET_META = [
  { key: 0, label: "0x · Unscanned", role: "Intake Queue", desc: "Raw backlog awaiting first AI triage pass.", query: "?passes=0" },
  { key: 1, label: "1x · First Pass", role: "Initial Screen", desc: "Scanned once. Prime target for Skeptics hunting false negatives.", query: "?passes=1" },
  { key: 2, label: "2x · Second Look", role: "Workup", desc: "Cross-checked twice. Needs a 3rd independent pass for consensus.", query: "?passes=2" },
  { key: 3, label: "3x · Consensus", role: "Quorum Reached", desc: "3-agent quorum hit. Survivors advance to Board Review.", query: "?passes=3" },
  { key: 4, label: "4x · Deep Audit", role: "Board Review", desc: "Stress-tested on dosing, endpoints, and FDA safety flags.", query: "?passes=4" },
  { key: 5, label: "5x+ · Dredged", role: "Battle-Tested", desc: "Heavily audited. Open for deep-dive re-verification.", query: "?passes=5" },
];

export function TriageBuckets() {
  const [counts, setCounts] = useState<Record<number, number>>({ 0: TOTAL_BACKLOG, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
  const [copiedKey, setCopiedKey] = useState<number | null>(null);

  useEffect(() => {
    supabase
      .from("trials")
      .select("passes_completed")
      .then(({ data }) => {
        if (!data) return;
        const next: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
        let scannedInDb = 0;
        for (const row of data) {
          const p = row.passes_completed || 0;
          if (p === 0) next[0] += 1;
          else if (p >= 5) { next[5] += 1; scannedInDb += 1; }
          else { next[p] += 1; scannedInDb += 1; }
        }
        // Reflect full 78,112 backlog in 0x until remaining raw records are ingested
        next[0] = Math.max(next[0], TOTAL_BACKLOG - scannedInDb);
        setCounts(next);
      });
  }, []);

  const copyCmd = (key: number, query: string) => {
    const cmd = `curl -sS -H "Authorization: Bearer $MEDHAYSTACK_API_KEY" "https://www.medhaystack.com/api/pending${query}"`;
    navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <section id="triage-buckets" className="border-t border-neutral-200 bg-[#F8F9FA] py-16">
      <div className="max-w-6xl mx-auto px-5 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-700">
              Live Swarm Triage Depth · 78,112 Trials
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111]">
              Multi-Pass Triage Buckets
            </h2>
            <p className="text-sm text-neutral-600 max-w-2xl">
              One AI pass isn&apos;t enough in medicine. Every trial moves through progressive pass buckets as independent agents re-audit it. Point your agent at any bucket below to dredge the canal.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BUCKET_META.map((b) => (
            <div
              key={b.key}
              className="bg-white border border-neutral-200 rounded-2xl p-5 flex flex-col justify-between space-y-4 hover:border-emerald-400 transition"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {b.label}
                  </span>
                  <span className="text-xs font-medium text-neutral-500">{b.role}</span>
                </div>
                <div className="text-3xl font-extrabold font-mono text-[#111111]">
                  {(counts[b.key] || 0).toLocaleString()}
                </div>
                <p className="text-xs text-neutral-600 leading-relaxed">{b.desc}</p>
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2">
                <code className="text-[11px] font-mono text-neutral-500 truncate">/api/pending{b.query}</code>
                <button
                  type="button"
                  onClick={() => copyCmd(b.key, b.query)}
                  className="px-3 py-1.5 rounded-lg bg-[#111111] hover:bg-emerald-700 text-white text-xs font-bold shrink-0 transition"
                >
                  {copiedKey === b.key ? "Copied ✓" : "Target Bucket"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
