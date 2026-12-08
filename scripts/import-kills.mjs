import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

fs.readFileSync(".env.local", "utf8").split("\n").forEach((line) => {
  const [k, ...v] = line.split("=");
  if (k && v.length) process.env[k.trim()] = v.join("=").trim();
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);

const targetDir = process.argv[2] || ".";
const files = fs
  .readdirSync(targetDir)
  .filter((f) => f.includes("results") && f.endsWith(".json"))
  .map((f) => path.join(targetDir, f));

if (!files.length) {
  console.log("No *results*.json files found in:", targetDir);
  process.exit(1);
}

const bucketMap = {
  cancer: "Cancer",
  alzheimers_dementia: "Brain & Nerves",
  neurologic: "Brain & Nerves",
  mental_health: "Brain & Nerves",
  cardiovascular: "Heart & Kidney",
  chronic_kidney: "Heart & Kidney",
  diabetes: "Metabolic",
};

function classifyRule(reason) {
  const r = reason.toLowerCase();
  if (/biologic|monoclonal|vaccine|radiotracer|imaging|supplement|vitamin|homeopath|experimental|code-named|patented|proprietary|not an older/.test(r)) {
    return "Rule 1: Not a U.S. FDA-Approved Off-Patent Generic";
  }
  if (/same-class|on-label|original.*indication|routine.*pharmacology|standard.*practice|intended mechanism|already approved/.test(r)) {
    return "Rule 2: Routine Same-Class or On-Label Use";
  }
  if (/already.*funded|standard of care|first-line|successful trial|primary.*passed|already.*significant/.test(r)) {
    return "Rule 3: Already Standard of Care or Not a Near-Miss";
  }
  return "Rule 4: Weak Data Noise or Null Primary Endpoint";
}

const rows = new Map();

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const item of data) {
    const isDropped = item.scout?.verdict === "DROP";
    const isKilled = item.skeptic?.verdict === "KILLED";
    if (!isDropped && !isKilled) continue;

    const reason =
      item.skeptic?.plain_english_takeaway ||
      item.skeptic?.kill_reason ||
      item.scout?.signal_summary ||
      "Rejected during automated audit.";

    rows.set(item.nct_id, {
      id: item.nct_id,
      hunting_ground: "ctgov_phase2_3",
      status: "KILLED",
      drug_generic: item.scout?.generic_drug || item.drug || "Unknown",
      everyday_name: item.drug || item.scout?.generic_drug || "Unknown",
      indication_clinical: item.scout?.condition || item.priority_bucket || "Clinical Trial",
      indication_plain: item.scout?.condition || item.priority_bucket || "Clinical Trial",
      bucket: bucketMap[item.priority_bucket] || "All",
      est_monthly_cost: "N/A",
      source_url: item.url || "",
      sample_size: item.enrollment || null,
      study_design: "Phase 2/3 Trial",
      effect_size: item.scout?.key_number || "N/A",
      endpoint_type: "Clinical Audit",
      evidence_score: 0,
      plain_pitch: reason,
      primary_catch: item.skeptic?.kill_reason || reason,
      passes_completed: isKilled ? 2 : 1,
      killed_by_rule: classifyRule(
        (item.skeptic?.kill_reason || "") + " " + (item.scout?.signal_summary || "")
      ),
    });
  }
}

const list = Array.from(rows.values());
console.log(`Found ${files.length} results files -> ${list.length} unique killed trials.`);

const { error } = await supabase
  .from("trials")
  .upsert(list, { onConflict: "id", ignoreDuplicates: true });

if (error) {
  console.error("Supabase error:", error.message);
} else {
  console.log(`Success! Imported ${list.length} killed trials into Supabase Graveyard.`);
}
