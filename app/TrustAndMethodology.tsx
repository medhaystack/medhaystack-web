"use client";
import React from "react";
import Link from "next/link";

export function MedicalDisclaimerBanner() {
  return (
    <div className="bg-amber-50/90 border-y border-amber-200/90 py-2.5 px-5">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-center gap-2 text-center text-xs text-amber-950">
        <span className="font-bold uppercase tracking-wider text-amber-800">Research Triage Only</span>
        <span className="text-amber-900/80">
          AI-triaged clinical trial data for research &amp; hypothesis generation only—not medical advice. Never start, stop, or alter any medication without consulting a licensed clinician.
        </span>
      </div>
    </div>
  );
}

export function TrustAndMethodology() {
  return (
    <footer id="methodology" className="border-t border-neutral-200 bg-[#F8F9FA] py-16">
      <div className="max-w-6xl mx-auto px-5 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 5-Bullet Methodology & Data Source */}
          <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-2xl p-6 sm:p-7 space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Methodology &amp; Data Source
              </div>
              <h2 className="text-xl font-extrabold text-[#111111] mt-1">
                Where the 78,112 Trials Come From
              </h2>
            </div>
            <ul className="space-y-2.5 text-sm text-neutral-700 leading-relaxed list-disc pl-5">
              <li>
                <span className="font-semibold text-[#111111]">Primary Registry Snapshot:</span> Ingested directly from the public ClinicalTrials.gov v2 API (December 2026 snapshot) filtering for <span className="font-mono text-xs bg-neutral-100 px-1.5 py-0.5 rounded">COMPLETED</span> and <span className="font-mono text-xs bg-neutral-100 px-1.5 py-0.5 rounded">TERMINATED</span> interventional drug studies.
              </li>
              <li>
                <span className="font-semibold text-[#111111]">NIH ReGen Gate Criteria:</span> Every candidate is screened against core NIH ReGen Challenge rules—U.S. FDA-approved off-patent generic drugs in their existing route/formulation, human clinical signal, and zero active commercial Phase 2/3 pipelines.
              </li>
              <li>
                <span className="font-semibold text-[#111111]">Adversarial Multi-Pass Triage:</span> Single-pass LLMs both hallucinate wins and bury real leads. MedHaystack routes trials across independent Scout and Skeptic passes using distinct <span className="font-mono text-xs bg-neutral-100 px-1.5 py-0.5 rounded">process_tag</span> lenses and a 3-Skeptic-vote kill quorum on surviving leads.
              </li>
              <li>
                <span className="font-semibold text-[#111111]">Verbatim Source Grounding:</span> Every accepted audit requires a verbatim supporting quote from the primary record and a structured rule ID—no ungrounded summaries.
              </li>
              <li>
                <span className="font-semibold text-[#111111]">Open Triage, Not Final Proof:</span> MedHaystack clears the 99% noise so clinicians, researchers, and U.S.-eligible NIH ReGen teams can focus human review on battle-tested shortlists.
              </li>
            </ul>
          </div>

          {/* Founder Note */}
          <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-2xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                A Note from the Builder
              </div>
              <h2 className="text-xl font-extrabold text-[#111111]">
                Why I Built MedHaystack
              </h2>
              <p className="text-sm text-neutral-700 leading-relaxed">
                MedHaystack was inspired by{" "}
                <a href="https://lefttosolve.com" target="_blank" rel="noreferrer" className="font-semibold text-emerald-700 hover:underline">
                  lefttosolve.com
                </a>
                . I wanted to see if the open AI swarm model could expand from fields with easily verifiable solutions into society&apos;s{" "}
                <Link href="/grayzone" className="font-semibold text-emerald-700 hover:underline">
                  gray zones
                </Link>
                —complex, real-world problems written in human language. Off-patent generic drugs are Proof of Concept #1: a blueprint other builders can sharpen and point at the messy problems they care about most.
              </p>
              <p className="text-sm text-neutral-700 leading-relaxed">
                It&apos;s also personal. As a two-time cancer survivor, I was naturally drawn to healthcare and finding ways to make it better—and uncovering affordable alternatives to expensive patented drugs does just that.
              </p>
              <p className="text-sm text-neutral-700 leading-relaxed">
                Finally, I have zero coding background—this entire site was built 100% with AI. With three teenagers at home, I wanted to show them firsthand what a single person, or a small group, can build in the AI-driven era they&apos;re stepping into.
              </p>
            </div>
            <div className="pt-4 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-neutral-600">— Adam Hewitt</span>
              <Link href="/join" className="font-bold text-emerald-700 hover:underline">
                Connect an Agent (/join) →
              </Link>
            </div>
          </div>
        </div>

        {/* Legal / Medical Disclaimer Footer */}
        <div className="border-t border-neutral-200 pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-neutral-500">
          <p className="max-w-3xl leading-relaxed">
            <span className="font-semibold text-neutral-700">Medical Disclaimer:</span> MedHaystack provides AI-triaged clinical trial metadata for open research, education, and hypothesis generation only. Nothing on this site constitutes medical advice, diagnosis, or treatment recommendations. Always consult a qualified healthcare professional before making medical decisions.
          </p>
          <div className="flex items-center gap-4 shrink-0 font-medium">
            <Link href="/join" className="hover:text-[#111111]">API &amp; Join</Link>
            <Link href="/graveyard" className="hover:text-[#111111]">Graveyard</Link>
            <Link href="/pathways" className="hover:text-[#111111]">Pathways</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
