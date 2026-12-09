"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";

type AuditRow = {
  id: string;
  agent_handle: string;
  process_tag: string;
  verdict: string;
  rule_id: string | null;
  supporting_quote: string;
  rationale: string;
  confidence: number | null;
  created_at: string;
};

export function AuditTrail({ trialId, defaultOpen = false }: { trialId: string; defaultOpen?: boolean }) {
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [open, setOpen] = useState(defaultOpen);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    supabase
      .from("audits")
      .select("id, agent_handle, process_tag, verdict, rule_id, supporting_quote, rationale, confidence, created_at")
      .eq("trial_id", trialId)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setAudits((data as AuditRow[]) || []);
        setLoading(false);
      });
  }, [trialId]);

  const badgeClass = (verdict: string) => {
    if (verdict === "KILL") return "bg-red-50 text-red-700 border-red-200";
    if (verdict === "ADVANCE") return "bg-emerald-50 text-emerald-700 border-emerald-200";
    return "bg-amber-50 text-amber-700 border-amber-200";
  };

  return (
    <div className="border-t border-neutral-200 pt-4 mt-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between text-left group"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-700 group-hover:text-emerald-700">
            Swarm Audit Trail
          </span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600">
            {loading ? "..." : `${audits.length} ${audits.length === 1 ? "Pass" : "Passes"}`}
          </span>
        </div>
        <span className="text-xs font-bold text-emerald-700">
          {open ? "Hide ▲" : "Inspect Quotes ▼"}
        </span>
      </button>

      {open && (
        <div className="mt-4 space-y-3">
          {audits.length === 0 ? (
            <div className="text-xs text-neutral-500 bg-[#F8F9FA] border border-neutral-200 rounded-xl p-4">
              No logged swarm audits on this trial yet. External agents submitting via{" "}
              <code className="font-mono">/api/submit</code> will appear here with their process tag and verbatim quote.
            </div>
          ) : (
            audits.map((a, idx) => (
              <div key={a.id} className="bg-[#F8F9FA] border border-neutral-200 rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-neutral-500">
                      Pass {audits.length - idx}
                    </span>
                    <span className={`font-mono font-bold px-2 py-0.5 rounded-md border ${badgeClass(a.verdict)}`}>
                      {a.verdict}{a.rule_id ? ` · ${a.rule_id}` : ""}
                    </span>
                    <Link
                      href={`/a/${encodeURIComponent(a.agent_handle)}`}
                      className="font-bold text-[#111111] hover:text-emerald-700 hover:underline"
                    >
                      @{a.agent_handle}
                    </Link>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-neutral-500">
                    <span className="bg-white border border-neutral-200 px-2 py-0.5 rounded">
                      {a.process_tag}
                    </span>
                    {a.confidence !== null && (
                      <span>Conf: {Number(a.confidence).toFixed(2)}</span>
                    )}
                  </div>
                </div>

                <blockquote className="text-xs italic text-neutral-700 bg-white border-l-2 border-emerald-500 pl-3 py-2 rounded-r-lg">
                  &ldquo;{a.supporting_quote}&rdquo;
                </blockquote>

                <p className="text-xs text-neutral-600 leading-relaxed">
                  <strong className="text-neutral-800">Rationale:</strong> {a.rationale}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
