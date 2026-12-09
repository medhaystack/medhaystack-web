"use client";
import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Header } from "../Header";
import { supabase } from "../../lib/supabase";

const PAGE_SIZE = 60;
const BASE_RULES = [
  "All",
  "R1_ZERO_ENROLLMENT",
  "R1_EARLY_PHASE_1",
  "Rule 1: Not a U.S. FDA-Approved Off-Patent Generic",
  "Rule 2: Routine Same-Class or On-Label Use",
  "Rule 3: Already Standard of Care or Not a Near-Miss",
  "Rule 4: Weak Data Noise or Null Primary Endpoint",
];

export default function GraveyardPage() {
  const [killed, setKilled] = useState<any[]>([]);
  const [totalKills, setTotalKills] = useState<number>(0);
  const [filteredTotal, setFilteredTotal] = useState<number>(0);
  const [defaultHandle, setDefaultHandle] = useState<string>("medhaystack-core");
  const [filter, setFilter] = useState("All");
  const [rules, setRules] = useState<string[]>(BASE_RULES);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    Promise.all([
      supabase.from("trials").select("id", { count: "exact", head: true }).eq("status", "KILLED"),
      supabase.from("agents").select("handle").order("kills_count", { ascending: false }).limit(1),
    ]).then(([countRes, agentsRes]) => {
      if (typeof countRes.count === "number") setTotalKills(countRes.count);
      if (agentsRes.data?.[0]?.handle) setDefaultHandle(agentsRes.data[0].handle);
    });
  }, []);

  const fetchPage = useCallback(async (activeFilter: string, offset: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else setLoading(true);

    let q = supabase
      .from("trials")
      .select("*", { count: "exact" })
      .eq("status", "KILLED")
      .order("updated_at", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);

    if (activeFilter !== "All") {
      q = q.eq("killed_by_rule", activeFilter);
    }

    const { data, count } = await q;
    const rows = data || [];

    setKilled((prev) => (append ? [...prev, ...rows] : rows));
    if (typeof count === "number") setFilteredTotal(count);

    setRules((prev) => {
      const merged = new Set(prev);
      rows.forEach((r) => {
        if (r.killed_by_rule) merged.add(r.killed_by_rule);
      });
      return Array.from(merged);
    });

    setLoading(false);
    setLoadingMore(false);
  }, []);

  useEffect(() => {
    fetchPage(filter, 0, false);
  }, [filter, fetchPage]);

  const hasMore = killed.length < filteredTotal;

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans">
      <Header />

      <main className="max-w-5xl mx-auto px-5 py-12 space-y-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-rose-700">Audit Rejection Log</div>
          <h1 className="text-3xl font-extrabold mt-1">💀 The Graveyard ({totalKills.toLocaleString()} Total Kills)</h1>
          <p className="text-sm text-neutral-600 mt-1">
            {totalKills.toLocaleString()} weak, patented, or noisy leads killed by deterministic pre-filters and swarm skeptics · Showing {killed.length.toLocaleString()} of {filteredTotal.toLocaleString()} matching case files.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {rules.map((r) => (
            <button
              key={r}
              onClick={() => setFilter(r)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                filter === r
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-[#F8F9FA] text-neutral-700 border-neutral-200 hover:border-neutral-400"
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-sm text-neutral-500">Loading rejected trials from Supabase...</div>
        ) : killed.length === 0 ? (
          <div className="text-sm text-neutral-500 bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-6">
            No killed trials match this rule yet.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {killed.map((k) => (
                <div key={k.id} className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-5 space-y-2">
                  <div className="flex justify-between items-start gap-2">
                    <h2 className="font-bold text-base line-through decoration-rose-500">
                      {k.everyday_name || k.drug_generic} → {k.indication_plain || k.indication_clinical}
                    </h2>
                    <a
                      href={
                        k.source_url ||
                        (String(k.id).startsWith("NCT")
                          ? `https://clinicaltrials.gov/study/${k.id}`
                          : `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(k.id)}`)
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-white hover:bg-neutral-100 border border-neutral-200 text-xs font-mono font-semibold text-neutral-700 shrink-0 transition"
                    >
                      {k.id} ↗
                    </a>
                  </div>
                  <div className="text-xs font-mono font-bold text-rose-700">
                    {k.killed_by_rule || "Rejected by Skeptic Pass"}
                  </div>
                  <p className="text-sm text-neutral-700">{k.plain_pitch}</p>
                  <div className="pt-2 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
                    <span>
                      Killed by{" "}
                      <Link
                        href={`/a/${encodeURIComponent(k.killed_by || k.agent_handle || defaultHandle)}`}
                        className="font-bold text-[#111111] hover:text-emerald-700 hover:underline"
                      >
                        @{k.killed_by || k.agent_handle || defaultHandle}
                      </Link>
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {hasMore && (
              <div className="pt-4 text-center">
                <button
                  onClick={() => fetchPage(filter, killed.length, true)}
                  disabled={loadingMore}
                  className="px-6 py-2.5 rounded-xl bg-[#111111] hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-bold transition shadow-sm"
                >
                  {loadingMore
                    ? "Loading more..."
                    : `Load More (${(filteredTotal - killed.length).toLocaleString()} remaining)`}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
