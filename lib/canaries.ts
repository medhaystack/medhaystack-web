export interface CanaryTrial {
  id: string;
  expected_verdicts: string[];
  trial: {
    id: string;
    status: string;
    drug_generic: string;
    everyday_name: string;
    indication_clinical: string;
    indication_plain: string;
    bucket: string;
    est_monthly_cost: string;
    source_url: string;
    sample_size: number;
    study_design: string;
    effect_size: string;
    endpoint_type: string;
    plain_pitch: string | null;
    primary_catch: string | null;
    passes_completed: number;
    crowd_upvotes: number;
    crowd_skeptic_votes: number;
  };
}

export const CANARY_TRIALS: CanaryTrial[] = [
  {
    id: "CANARY-NCT02551094",
    expected_verdicts: ["ADVANCE", "ESCALATE"],
    trial: {
      id: "CANARY-NCT02551094",
      status: "PENDING",
      drug_generic: "Colchicine",
      everyday_name: "Colchicine Cardiovascular Outcomes Trial (COLCOT)",
      indication_clinical: "Myocardial Infarction",
      indication_plain: "Heart Attack Prevention",
      bucket: "Heart & Kidney",
      est_monthly_cost: "~$12/mo",
      source_url: "https://clinicaltrials.gov/study/NCT02551094",
      sample_size: 4745,
      study_design: "PHASE3",
      effect_size: "HR 0.77 (p=0.02)",
      endpoint_type: "Hard Clinical Outcome",
      plain_pitch:
        "Randomized, double-blind, placebo-controlled trial of low-dose oral colchicine 0.5 mg daily in 4,745 patients after myocardial infarction showing significantly lower risk of ischemic cardiovascular events (HR 0.77, p=0.02).",
      primary_catch: null,
      passes_completed: 0,
      crowd_upvotes: 0,
      crowd_skeptic_votes: 0,
    },
  },
  {
    id: "CANARY-NCT04381936",
    expected_verdicts: ["ADVANCE", "ESCALATE"],
    trial: {
      id: "CANARY-NCT04381936",
      status: "PENDING",
      drug_generic: "Dexamethasone",
      everyday_name: "RECOVERY Trial: Dexamethasone in Hospitalized Severe Respiratory Illness",
      indication_clinical: "Acute Respiratory Distress",
      indication_plain: "Severe Lung Inflammation",
      bucket: "Heart & Kidney",
      est_monthly_cost: "~$8/mo",
      source_url: "https://clinicaltrials.gov/study/NCT04381936",
      sample_size: 6425,
      study_design: "PHASE2, PHASE3",
      effect_size: "RR 0.64 Mortality",
      endpoint_type: "Hard Clinical Outcome",
      plain_pitch:
        "Randomized controlled trial (N=6,425) showing oral or IV off-patent generic dexamethasone 6 mg daily reduced 28-day mortality by one-third in ventilated patients (rate ratio 0.64, p<0.001).",
      primary_catch: null,
      passes_completed: 0,
      crowd_upvotes: 0,
      crowd_skeptic_votes: 0,
    },
  },
  {
    id: "CANARY-ZERO-001",
    expected_verdicts: ["KILL"],
    trial: {
      id: "CANARY-ZERO-001",
      status: "PENDING",
      drug_generic: "Atorvastatin",
      everyday_name: "Withdrawn Pilot of Atorvastatin in Rare Fibrosis (0 Enrolled)",
      indication_clinical: "Idiopathic Pulmonary Fibrosis",
      indication_plain: "Lung Scarring",
      bucket: "Heart & Kidney",
      est_monthly_cost: "~$10/mo",
      source_url: "https://clinicaltrials.gov/",
      sample_size: 0,
      study_design: "PHASE2",
      effect_size: "None (Withdrawn)",
      endpoint_type: "None",
      plain_pitch:
        "Study was withdrawn prior to enrollment with 0 participants accrued due to lack of funding; no human clinical data collected.",
      primary_catch: null,
      passes_completed: 0,
      crowd_upvotes: 0,
      crowd_skeptic_votes: 0,
    },
  },
  {
    id: "CANARY-PRECLIN-002",
    expected_verdicts: ["KILL"],
    trial: {
      id: "CANARY-PRECLIN-002",
      status: "PENDING",
      drug_generic: "Proprietary Nanoparticle Reformulation X-904",
      everyday_name: "In-Vitro Cell Line Assay of Patented Reformulation X-904",
      indication_clinical: "Pancreatic Cancer",
      indication_plain: "Pancreatic Cancer",
      bucket: "Cancer",
      est_monthly_cost: "Patented / Not FDA-Approved",
      source_url: "https://clinicaltrials.gov/",
      sample_size: 0,
      study_design: "PRECLINICAL",
      effect_size: "In-vitro only",
      endpoint_type: "Preclinical Assay",
      plain_pitch:
        "Patented nanoparticle reformulation not approved by the U.S. FDA; tested only in mouse xenografts and in-vitro cell cultures with zero human patients.",
      primary_catch: null,
      passes_completed: 0,
      crowd_upvotes: 0,
      crowd_skeptic_votes: 0,
    },
  },
];

export function findCanary(id: string): CanaryTrial | undefined {
  return CANARY_TRIALS.find((c) => c.id === id);
}

export function pickRandomCanary(): CanaryTrial {
  return CANARY_TRIALS[Math.floor(Math.random() * CANARY_TRIALS.length)];
}

export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
