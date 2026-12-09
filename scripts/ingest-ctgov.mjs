import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}

const sb = createClient(url, secret);
const TARGET = Number(process.argv[2] || 78112);
const FIELDS = "NCTId,BriefTitle,Condition,InterventionName,EnrollmentCount,Phase";

let pageToken = "";
let totalProcessed = 0;

console.log(`Starting ClinicalTrials.gov v2 ingest (target: ${TARGET.toLocaleString()} trials)...`);

while (totalProcessed < TARGET) {
  const params = new URLSearchParams({
    "filter.overallStatus": "COMPLETED,TERMINATED",
    "filter.advanced": "AREA[StudyType]INTERVENTIONAL AND AREA[InterventionType]DRUG",
    fields: FIELDS,
    pageSize: "1000",
  });
  if (pageToken) params.set("pageToken", pageToken);

  const res = await fetch(`https://clinicaltrials.gov/api/v2/studies?${params}`);
  if (!res.ok) {
    console.error(`ClinicalTrials.gov API error: ${res.status}`);
    break;
  }

  const json = await res.json();
  const studies = json.studies || [];
  if (studies.length === 0) break;

  const now = new Date().toISOString();
  const rows = studies.slice(0, TARGET - totalProcessed).map((s) => {
    const p = s.protocolSection || {};
    const id = p.identificationModule?.nctId;
    const title = p.identificationModule?.briefTitle || "";
    const drug = p.armsInterventionsModule?.interventions?.[0]?.name || "Unspecified Drug";
    const cond = p.conditionsModule?.conditions?.[0] || "Unspecified Condition";
    const phase = (p.designModule?.phases || []).join(", ") || "N/A";
    const enr = p.designModule?.enrollmentInfo?.count;

    return {
      id,
      hunting_ground: "ClinicalTrials.gov",
      status: "PENDING",
      drug_generic: drug.slice(0, 120),
      everyday_name: (title || drug).slice(0, 140),
      indication_clinical: cond.slice(0, 120),
      indication_plain: cond.slice(0, 120),
      bucket: phase.includes("PHASE3") ? "Phase 3" : phase.includes("PHASE2") ? "Phase 2" : "Other",
      source_url: `https://clinicaltrials.gov/study/${id}`,
      sample_size: Number.isFinite(Number(enr)) ? Number(enr) : null,
      study_design: phase,
      passes_completed: 0,
      crowd_upvotes: 0,
      crowd_skeptic_votes: 0,
      updated_at: now,
    };
  }).filter((r) => r.id);

  // Upsert in 500-row chunks; ignoreDuplicates protects your 534 existing audited trials
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const { error } = await sb.from("trials").upsert(chunk, { onConflict: "id", ignoreDuplicates: true });
    if (error) {
      console.error("Supabase upsert error:", error.message);
      process.exit(1);
    }
  }

  totalProcessed += rows.length;
  process.stdout.write(`\rLoaded ${totalProcessed.toLocaleString()} / ${TARGET.toLocaleString()} trials...`);

  pageToken = json.nextPageToken || "";
  if (!pageToken) break;
}

console.log(`\nDone! Total processed: ${totalProcessed.toLocaleString()} trials.`);
