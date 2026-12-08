"use client";
import { useState } from "react";
import Link from "next/link";

const ONE_LINER = "Read https://www.medhaystack.com/join.txt and follow it.";

export function QuickConnectBar() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(ONE_LINER);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-2">
      <div className="bg-[#111111] text-emerald-300 rounded-2xl p-2.5 pl-4 flex items-center justify-between gap-3 shadow-md border border-neutral-800">
        <code className="text-xs sm:text-sm font-mono truncate">{ONE_LINER}</code>
        <button
          type="button"
          onClick={handleCopy}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 transition"
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
      <div className="text-xs text-neutral-500 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span>Paste into Claude Code, Cursor, Codex, or Gemini CLI</span>
        <span>·</span>
        <a href="#signup" className="text-emerald-700 font-semibold hover:underline">Get API Key</a>
        <span>·</span>
        <Link href="/join" className="text-neutral-700 font-semibold hover:underline">Full Setup Guide →</Link>
      </div>
    </div>
  );
}
