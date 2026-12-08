"use client";
import React from "react";

export function WhyItMatters() {
  const cards = [
    {
      num: "01",
      title: "The Generic Drug Blind Spot",
      body: "Once a drug loses patent protection, no pharmaceutical company can make back the cost of a $50M Phase 3 trial. As a result, promising potential cures sitting on pharmacy shelves for $10/month get ignored.",
    },
    {
      num: "02",
      title: "78,112 Unaudited Studies",
      body: "Tens of thousands of completed academic trials and real-world patient cohorts sit buried in ClinicalTrials.gov and PubMed—far too large a backlog for any single research team to audit rigorously.",
    },
    {
      num: "03",
      title: "Billions in Avoidable Costs",
      body: "Every validated off-patent generic drug that replaces or augments a $100,000/year specialty therapy can save patients, insurers, and taxpayers billions in unnecessary medical bills.",
    },
  ];

  return (
    <section id="why" className="border-t border-neutral-200 bg-[#F8F9FA] py-16">
      <div className="max-w-6xl mx-auto px-5 space-y-8">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Why Is This Important?</div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111] mt-1">
            Cheap Generic Drugs Have No Sales Force—So Promising Potential Cures Get Ignored.
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {cards.map((c) => (
            <div key={c.num} className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-2.5">
              <div className="text-xs font-mono font-bold text-emerald-700">{c.num}</div>
              <h3 className="text-lg font-bold text-[#111111]">{c.title}</h3>
              <p className="text-sm text-neutral-600 leading-relaxed">{c.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
