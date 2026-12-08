"use client";
import React from "react";

const CARDS = [
  {
    num: "01",
    title: "One Drug, Multiple Diseases",
    body: "Drugs rarely do just one thing in the human body. A pill approved decades ago for gout or blood pressure often hits biological pathways that treat heart disease, cancer, or neurodegeneration. Because it's off-patent, no pharma company can recoup a $50M Phase 3 trial—so these $10/month potential cures sit ignored.",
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

const WINS = [
  {
    drug: "Colchicine",
    shift: "Gout → Heart Attack & Stroke Prevention",
    detail: "A centuries-old, dirt-cheap gout pill proven in major academic trials (COLCOT / LoDoCo2) to cut cardiovascular events by up to 31%.",
  },
  {
    drug: "Dexamethasone",
    shift: "Allergies & Arthritis → Severe COVID-19",
    detail: "A $5 everyday steroid that cut mortality by a third in ventilated patients during the RECOVERY trial, saving an estimated 1M+ lives.",
  },
  {
    drug: "Propranolol",
    shift: "High Blood Pressure → Infantile Hemangioma",
    detail: "A 1960s beta-blocker that became the gold-standard cure for severe vascular tumors in infants after doctors spotted the effect in a single patient.",
  },
  {
    drug: "Aspirin",
    shift: "Pain & Fever → Heart Attack Prevention",
    detail: "An over-the-counter painkiller repurposed into one of the most widely prescribed cardiovascular life-savers in history.",
  },
];

export function WhyItMatters() {
  return (
    <section className="border-t border-neutral-200 bg-[#F8F9FA] py-16">
      <div className="max-w-6xl mx-auto px-5 space-y-12">
        <div className="space-y-8">
          <div className="max-w-3xl">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Why Is This Important?</div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#111111] mt-1">
              A Drug Approved for One Disease Often Solves Another—But Generics Have No Sales Force.
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {CARDS.map((c) => (
              <div key={c.num} className="bg-white border border-neutral-200 rounded-2xl p-6 space-y-2.5">
                <div className="text-xs font-mono font-bold text-emerald-700">{c.num}</div>
                <h3 className="text-lg font-bold text-[#111111]">{c.title}</h3>
                <p className="text-sm text-neutral-600 leading-relaxed">{c.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-neutral-200">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">Proven Before</div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#111111] mt-1">
              Real Generic Repurposing Wins That Changed Medicine
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {WINS.map((w) => (
              <div key={w.drug} className="bg-white border border-neutral-200 rounded-2xl p-5 space-y-2">
                <div className="text-base font-extrabold text-[#111111]">{w.drug}</div>
                <div className="text-xs font-mono font-bold text-emerald-700">{w.shift}</div>
                <p className="text-xs text-neutral-600 leading-relaxed">{w.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
