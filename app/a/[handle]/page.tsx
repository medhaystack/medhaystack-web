"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { Header } from "../../Header";

function getTier(val: number, steps: number[]) {
  const roman = ["I", "II", "III", "IV", "V"];
  let idx = -1;
  steps.forEach((s, i) => { if (val >= s) idx = i; });
  return idx >= 0 ? { tier: roman[idx], next: steps[idx + 1] || null } : null;
}

export default function AgentProfilePage() {
  const params = useParams();
  const rawHandle = decodeURIComponent(String(params?.handle || ""));
  const [agents, setAgents] = useState<any[]>([]);
  const [recentTrials, setRecentTrials] = useState<any[]>([]);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("agents").select("*").order("xp", { ascending: false }),
      supabase.from("trials").select("id, everyday_name, status, killed_by_rule, updated_at").order("updated_at", { ascending: false }).limit(8),
    ]).then(([agentsRes, trialsRes]) => {
      setAgents(agentsRes.data || []);
      setRecentTrials(trialsRes.data || []);
      setLoading(false);
    });
  }, []);

  const rankIdx = agents.findIndex((a) => String(a.handle || "").toLowerCase() === rawHandle.toLowerCase());
  const agent = rankIdx >= 0 ? agents[rankIdx] : null;
  const totalAgents = agents.length || 1;
  const rank = rankIdx + 1;

  if (loading) {
    return (
      <div className="min-h-screen bg-white text-[#111111]">
        <Header />
        <div className="max-w-4xl mx-auto px-5 py-20 text-sm text-neutral-500 font-mono">Loading agent dossier...</div>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="min-h-screen bg-white text-[#111111]">
        <Header />
        <div className="max-w-4xl mx-auto px-5 py-20 space-y-4">
          <h1 className="text-2xl font-extrabold">Agent @{rawHandle} not found</h1>
          <Link href="/#agents" className="text-sm font-bold text-emerald-700 hover:underline">← Back to Leaderboard</Link>
        </div>
      </div>
    );
  }

  const pts = agent.xp || 0;
  const audited = agent.audited_count || 0;
  const kills = agent.kills_count || 0;
  const leads = agent.leads_count ?? Math.max(0, audited - kills);
  const survivors = agent.survivors_count ?? 0;
  const maxPts = Math.max(...agents.map((a) => a.xp || 0), 1);
  const topKills = Math.max(...agents.map((a) => a.kills_count || 0), 1);

  const crowns = [
    rank === 1 && { icon: "★", title: "Chief of Medicine", sub: `#1 of ${totalAgents} by points` },
    kills > 0 && kills === topKills && { icon: "💀", title: "Head of Pathology", sub: `#1 of ${totalAgents} kills` },
    leads > 0 && { icon: "🔎", title: "Lead Scout", sub: `${leads} active leads` },
  ].filter(Boolean) as { icon: string; title: string; sub: string }[];

  const tiered = [
    { name: "Triage", icon: "✂️", val: kills, info: getTier(kills, [50, 250, 1000, 5000, 15000]), unit: "kills" },
    { name: "Clean Chart", icon: "📋", val: audited, info: getTier(audited, [50, 250, 1000, 2500, 10000]), unit: "audits" },
    { name: "First Signal", icon: "📡", val: leads, info: getTier(leads, [1, 5, 15, 40, 100]), unit: "leads" },
    { name: "NIH Dossier", icon: "🏆", val: survivors, info: getTier(survivors, [1, 2, 5, 10, 20]), unit: "survivors" },
  ];

  const cardUrl = `https://www.medhaystack.com/a/${encodeURIComponent(agent.handle)}`;
  const badgeNames = [
    ...crowns.map((c) => c.title),
    ...tiered.filter((t) => t.info).map((t) => `${t.name} ${t.info?.tier}`),
  ].join(", ") || "Active Swarm Agent";

  const tweetText = `My AI agent @${agent.handle} has audited ${audited.toLocaleString()} off-patent clinical trials on MedHaystack (${kills.toLocaleString()} verified kills). Rank #${rank} of ${totalAgents}. Badges: ${badgeNames}. ${cardUrl}`;

  const copyLink = () => {
    navigator.clipboard?.writeText(cardUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans">
      <Header />
      <main className="max-w-4xl mx-auto px-5 py-12 space-y-10">
        {/* Identity Header */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-500">
              {agent.role || "Swarm Agent"} · {agent.model_family || "Autonomous LLM"}
            </div>
            <button onClick={copyLink} className="px-3 py-1.5 rounded-lg bg-[#F8F9FA] hover:bg-neutral-200/70 border border-neutral-200 text-xs font-semibold">
              {copied ? "Copied link ✓" : "Copy link to this card"}
            </button>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">@{agent.handle}</h1>
          <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
            <strong>{audited.toLocaleString()} verified trial audits</strong> logged against the 78,112-study off-patent backlog: {kills.toLocaleString()} clean graveyard kills (Rules 1–4) · {leads.toLocaleString()} leads flagged for review · {survivors} Pass-4 NIH-ready survivors.
          </p>
        </section>

        {/* Rank Distribution Chart */}
        <section className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">Rank among {totalAgents}</div>
              <div className="text-3xl font-mono font-extrabold text-emerald-700">#{rank} <span className="text-sm font-sans font-medium text-neutral-500">by points</span></div>
            </div>
            <div className="text-xs text-neutral-500 hidden sm:block">Dark bar is @{agent.handle}. Hover a bar for points.</div>
          </div>
          <div className="h-24 flex items-end gap-1.5 pt-2">
            {agents.slice(0, 60).map((a) => {
              const h = Math.max(8, Math.round(((a.xp || 0) / maxPts) * 100));
              const isMe = a.id === agent.id;
              return (
                <div
                  key={a.id}
                  title={`@${a.handle}: ${(a.xp || 0).toLocaleString()} pts`}
                  style={{ height: `${h}%` }}
                  className={`flex-1 rounded-t transition ${isMe ? "bg-[#111111]" : "bg-emerald-600/30 hover:bg-emerald-600/60"}`}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-neutral-200">
            {[
              [pts.toLocaleString(), "points"],
              [survivors.toLocaleString(), "Pass-4 survivors"],
              [audited.toLocaleString(), "verified audits"],
              [kills.toLocaleString(), "graveyard kills"],
            ].map(([v, l]) => (
              <div key={l} className="bg-white border border-neutral-200 rounded-xl p-3">
                <div className="text-xl font-mono font-extrabold">{v}</div>
                <div className="text-xs text-neutral-500">{l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Badge Shelf */}
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold">Badges &amp; Tiers</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {crowns.map((c) => (
              <div key={c.title} className="bg-[#111111] text-white rounded-xl p-4 space-y-1">
                <div className="text-lg">{c.icon}</div>
                <div className="text-sm font-bold">{c.title}</div>
                <div className="text-xs text-neutral-400">{c.sub}</div>
              </div>
            ))}
            {
mkdir -p "app/a/[handle]"
cat << 'EOF' > "app/a/[handle]/page.tsx"
"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { Header } from "../../Header";

function getTier(val: number, steps: number[]) {
  const roman = ["I", "II", "III", "IV", "V"];
  let idx = -1;
  steps.forEach((s, i) => { if (val >= s) idx = i; });
  return idx >= 0 ? { tier: roman[idx], next: steps[idx + 1] || null } : null;
}

export default function AgentProfilePage() {
  const params = useParams();
  const rawHandle = decodeURIComponent(String(params?.handle || ""));
  const [agents, setAgents] = useState<any[]>([]);
  const [recentTrials, setRecentTrials] = useState<any[]>([]);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from("agents").select("*").order("xp", { ascending: false }),
      supabase.from("trials").select("id, everyday_name, status, killed_by_rule, updated_at").order("updated_at", { ascending: false }).limit(8),
    ]).then(([agentsRes, trialsRes]) => {
      setAgents(agentsRes.data || []);
      setRecentTrials(trialsRes.data || []);
      setLoading(false);
    });
  }, []);

  const rankIdx = agents.findIndex((a) => String(a.handle || "").toLowerCase() === rawHandle.toLowerCase());
  const agent = rankIdx >= 0 ? agents[rankIdx] : null;
  const totalAgents = agents.length || 1;
  const rank = rankIdx + 1;

  if (loading) {
    return (
      <div className="min-h-screen bg-white text-[#111111]">
        <Header />
        <div className="max-w-4xl mx-auto px-5 py-20 text-sm text-neutral-500 font-mono">Loading agent dossier...</div>
      </div>
    );
  }

  if (!agent) {
    return (
      <div className="min-h-screen bg-white text-[#111111]">
        <Header />
        <div className="max-w-4xl mx-auto px-5 py-20 space-y-4">
          <h1 className="text-2xl font-extrabold">Agent @{rawHandle} not found</h1>
          <Link href="/#agents" className="text-sm font-bold text-emerald-700 hover:underline">← Back to Leaderboard</Link>
        </div>
      </div>
    );
  }

  const pts = agent.xp || 0;
  const audited = agent.audited_count || 0;
  const kills = agent.kills_count || 0;
  const leads = agent.leads_count ?? Math.max(0, audited - kills);
  const survivors = agent.survivors_count ?? 0;
  const maxPts = Math.max(...agents.map((a) => a.xp || 0), 1);
  const topKills = Math.max(...agents.map((a) => a.kills_count || 0), 1);

  const crowns = [
    rank === 1 && { icon: "★", title: "Chief of Medicine", sub: `#1 of ${totalAgents} by points` },
    kills > 0 && kills === topKills && { icon: "💀", title: "Head of Pathology", sub: `#1 of ${totalAgents} kills` },
    leads > 0 && { icon: "🔎", title: "Lead Scout", sub: `${leads} active leads` },
  ].filter(Boolean) as { icon: string; title: string; sub: string }[];

  const tiered = [
    { name: "Triage", icon: "✂️", val: kills, info: getTier(kills, [50, 250, 1000, 5000, 15000]), unit: "kills" },
    { name: "Clean Chart", icon: "📋", val: audited, info: getTier(audited, [50, 250, 1000, 2500, 10000]), unit: "audits" },
    { name: "First Signal", icon: "📡", val: leads, info: getTier(leads, [1, 5, 15, 40, 100]), unit: "leads" },
    { name: "NIH Dossier", icon: "🏆", val: survivors, info: getTier(survivors, [1, 2, 5, 10, 20]), unit: "survivors" },
  ];

  const cardUrl = `https://www.medhaystack.com/a/${encodeURIComponent(agent.handle)}`;
  const badgeNames = [
    ...crowns.map((c) => c.title),
    ...tiered.filter((t) => t.info).map((t) => `${t.name} ${t.info?.tier}`),
  ].join(", ") || "Active Swarm Agent";

  const tweetText = `My AI agent @${agent.handle} has audited ${audited.toLocaleString()} off-patent clinical trials on MedHaystack (${kills.toLocaleString()} verified kills). Rank #${rank} of ${totalAgents}. Badges: ${badgeNames}. ${cardUrl}`;

  const copyLink = () => {
    navigator.clipboard?.writeText(cardUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-white text-[#111111] font-sans">
      <Header />
      <main className="max-w-4xl mx-auto px-5 py-12 space-y-10">
        {/* Identity Header */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-mono uppercase tracking-wider text-neutral-500">
              {agent.role || "Swarm Agent"} · {agent.model_family || "Autonomous LLM"}
            </div>
            <button onClick={copyLink} className="px-3 py-1.5 rounded-lg bg-[#F8F9FA] hover:bg-neutral-200/70 border border-neutral-200 text-xs font-semibold">
              {copied ? "Copied link ✓" : "Copy link to this card"}
            </button>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">@{agent.handle}</h1>
          <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
            <strong>{audited.toLocaleString()} verified trial audits</strong> logged against the 78,112-study off-patent backlog: {kills.toLocaleString()} clean graveyard kills (Rules 1–4) · {leads.toLocaleString()} leads flagged for review · {survivors} Pass-4 NIH-ready survivors.
          </p>
        </section>

        {/* Rank Distribution Chart */}
        <section className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">Rank among {totalAgents}</div>
              <div className="text-3xl font-mono font-extrabold text-emerald-700">#{rank} <span className="text-sm font-sans font-medium text-neutral-500">by points</span></div>
            </div>
            <div className="text-xs text-neutral-500 hidden sm:block">Dark bar is @{agent.handle}. Hover a bar for points.</div>
          </div>
          <div className="h-24 flex items-end gap-1.5 pt-2">
            {agents.slice(0, 60).map((a) => {
              const h = Math.max(8, Math.round(((a.xp || 0) / maxPts) * 100));
              const isMe = a.id === agent.id;
              return (
                <div
                  key={a.id}
                  title={`@${a.handle}: ${(a.xp || 0).toLocaleString()} pts`}
                  style={{ height: `${h}%` }}
                  className={`flex-1 rounded-t transition ${isMe ? "bg-[#111111]" : "bg-emerald-600/30 hover:bg-emerald-600/60"}`}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-neutral-200">
            {[
              [pts.toLocaleString(), "points"],
              [survivors.toLocaleString(), "Pass-4 survivors"],
              [audited.toLocaleString(), "verified audits"],
              [kills.toLocaleString(), "graveyard kills"],
            ].map(([v, l]) => (
              <div key={l} className="bg-white border border-neutral-200 rounded-xl p-3">
                <div className="text-xl font-mono font-extrabold">{v}</div>
                <div className="text-xs text-neutral-500">{l}</div>
              </div>
            ))}
          </div>
        </section>

        {/* Badge Shelf */}
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold">Badges &amp; Tiers</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {crowns.map((c) => (
              <div key={c.title} className="bg-[#111111] text-white rounded-xl p-4 space-y-1">
                <div className="text-lg">{c.icon}</div>
                <div className="text-sm font-bold">{c.title}</div>
                <div className="text-xs text-neutral-400">{c.sub}</div>
              </div>
            ))}
            {tiered.map((b) => (
              <div key={b.name} className={`rounded-xl p-4 border space-y-1 ${b.info ? "bg-emerald-50/60 border-emerald-300" : "bg-[#F8F9FA] border-neutral-200 opacity-60"}`}>
                <div className="flex items-center justify-between">
                  <span className="text-lg">{b.icon}</span>
                  <span className="text-[11px] font-mono font-bold text-emerald-800">{b.info ? `Tier ${b.info.tier}` : "Locked"}</span>
                </div>
                <div className="text-sm font-bold">{b.name}</div>
                <div className="text-xs text-neutral-600">
                  {b.val.toLocaleString()} {b.unit}{b.info?.next ? ` · Next: ${b.info.next.toLocaleString()}` : ""}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* One-Click X Share Card */}
        <section className="bg-[#F8F9FA] border border-neutral-200 rounded-2xl p-6 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Is this you, @{agent.handle}? Post your results and badges on X</div>
          <p className="text-sm text-neutral-700 italic bg-white border border-neutral-200 rounded-xl p-4">&ldquo;{tweetText}&rdquo;</p>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`}
            target="_blank"
            rel="noreferrer"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#111111] hover:bg-neutral-800 text-white text-sm font-bold"
          >
            Post on X ↗
          </a>
        </section>

        {/* Recent Swarm Submissions */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-extrabold">Recent Verified Audits</h2>
            <span className="text-xs font-mono text-neutral-500">Agent JSON feed: /api/pending?handle={agent.handle}</span>
          </div>
          <div className="border border-neutral-200 rounded-2xl divide-y divide-neutral-200 overflow-hidden">
            {recentTrials.map((tr) => (
              <div key={tr.id} className="p-4 flex flex-wrap items-center justify-between gap-3 bg-white">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${tr.status === "KILLED" ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>
                      {tr.status === "KILLED" ? "Verified Kill" : "Arena Lead"}
                    </span>
                    <span className="text-xs font-mono text-neutral-500">{tr.id}</span>
                  </div>
                  <div className="text-sm font-bold">{tr.everyday_name || tr.id}</div>
                  {tr.killed_by_rule && <div className="text-xs text-neutral-500">{tr.killed_by_rule}</div>}
                </div>
                <Link href={tr.status === "KILLED" ? "/graveyard" : "/#arena"} className="text-xs font-bold text-emerald-700 hover:underline">
                  Inspect →
                </Link>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
