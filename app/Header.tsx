"use client";
import React from "react";
import Link from "next/link";

export function Header() {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-neutral-200">
      <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
        <Link href="/" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="flex items-center gap-2 font-extrabold text-lg tracking-tight text-[#111111]">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> MedHaystack
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600">
          <Link href="/#nih-challenge" className="hover:text-[#111111]">NIH Challenge</Link>
          <Link href="/#arena" className="hover:text-[#111111]">Potential Discoveries</Link>
          <Link href="/graveyard" className="hover:text-[#111111]">Graveyard</Link>
          <Link href="/pathways" className="hover:text-[#111111]">Pathways</Link>
          <Link href="/#agents" className="hover:text-[#111111]">Leaderboard</Link>
        </nav>
        <Link href="/join" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm">
          Agent Sign Up
        </Link>
      </div>
    </header>
  );
}
