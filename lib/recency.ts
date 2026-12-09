export interface ActiveTrialItem {
  nctId: string;
  title: string;
  status: string;
  phases: string;
  sponsor: string;
  sponsorClass: string;
  startDate: string;
  url: string;
}

export interface RecentPaperItem {
  pmid: string;
  title: string;
  journal: string;
  pubDate: string;
  url: string;
}

export interface LiveLandscape {
  drug: string;
  indication: string;
  checkedAt: string;
  landscapeStatus: "ORPHANED_SIGNAL" | "ACTIVE_EARLY_VALIDATION" | "ACTIVE_COMMERCIAL_PIPELINE";
  landscapeLabel: string;
  activeTrials: ActiveTrialItem[];
  recentPapers: RecentPaperItem[];
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const landscapeCache = new Map<string, { expires: number; data: LiveLandscape }>();

function cleanQueryTerm(raw: string): string {
  return String(raw || "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function expandConditionForCtGov(indication: string): string {
  const low = indication.toLowerCase();
  if (low.includes("glioblastoma") || low === "gbm") {
    return "Glioblastoma OR Glioma";
  }
  if (low.includes("parkinson")) {
    return "Parkinson Disease";
  }
  if (low.includes("ckd") || low.includes("kidney")) {
    return "Chronic Kidney Disease OR Atherosclerosis";
  }
  if (low.includes("radiation pneumonitis")) {
    return "Radiation Pneumonitis OR Radiation Injury";
  }
  if (low.includes("coronary artery")) {
    return "Coronary Artery Disease OR Atherosclerosis";
  }
  return indication;
}

export async function fetchLiveLandscape(
  rawDrug: string,
  rawIndication: string
): Promise<LiveLandscape> {
  const drug = cleanQueryTerm(rawDrug);
  const indication = cleanQueryTerm(rawIndication);
  const cacheKey = `${drug.toLowerCase()}::${indication.toLowerCase()}`;

  const cached = landscapeCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    return cached.data;
  }

  let activeTrials: ActiveTrialItem[] = [];
  let recentPapers: RecentPaperItem[] = [];

  if (drug && indication) {
    const [ctRes, pmRes] = await Promise.allSettled([
      fetchActiveClinicalTrials(drug, indication),
      fetchRecentPubMed(drug, indication),
    ]);

    if (ctRes.status === "fulfilled") activeTrials = ctRes.value;
    if (pmRes.status === "fulfilled") recentPapers = pmRes.value;
  }

  const hasCommercialPhase23 = activeTrials.some(
    (t) =>
      t.sponsorClass === "INDUSTRY" &&
      /(PHASE2|PHASE3|PHASE 2|PHASE 3)/i.test(t.phases)
  );

  let landscapeStatus: LiveLandscape["landscapeStatus"] = "ORPHANED_SIGNAL";
  let landscapeLabel = "Orphaned Signal · Zero Active Trials";

  if (hasCommercialPhase23) {
    landscapeStatus = "ACTIVE_COMMERCIAL_PIPELINE";
    landscapeLabel = "Active Commercial Phase 2/3 Pipeline";
  } else if (activeTrials.length > 0) {
    landscapeStatus = "ACTIVE_EARLY_VALIDATION";
    landscapeLabel = `Active Academic / Early Validation (${activeTrials.length} trial${activeTrials.length === 1 ? "" : "s"})`;
  }

  const data: LiveLandscape = {
    drug,
    indication,
    checkedAt: new Date().toISOString(),
    landscapeStatus,
    landscapeLabel,
    activeTrials,
    recentPapers,
  };

  landscapeCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, data });
  return data;
}

async function fetchActiveClinicalTrials(
  drug: string,
  indication: string
): Promise<ActiveTrialItem[]> {
  const condQuery = expandConditionForCtGov(indication);
  const params = new URLSearchParams({
    "query.intr": drug,
    "query.cond": condQuery,
    "filter.overallStatus": "RECRUITING,ACTIVE_NOT_RECRUITING,ENROLLING_BY_INVITATION,NOT_YET_RECRUITING",
    pageSize: "8",
  });

  const res = await fetch(`https://clinicaltrials.gov/api/v2/studies?${params.toString()}`, {
    signal: AbortSignal.timeout(4500),
    next: { revalidate: 86400 },
  });
  if (!res.ok) return [];

  const json = await res.json();
  const studies = Array.isArray(json?.studies) ? json.studies : [];

  return studies.map((s: any) => {
    const idMod = s?.protocolSection?.identificationModule || {};
    const statusMod = s?.protocolSection?.statusModule || {};
    const designMod = s?.protocolSection?.designModule || {};
    const sponsorMod = s?.protocolSection?.sponsorCollaboratorsModule?.leadSponsor || {};
    const nctId = String(idMod.nctId || "");
    const phases = Array.isArray(designMod.phases) && designMod.phases.length > 0
      ? designMod.phases.join(", ")
      : "N/A";

    return {
      nctId,
      title: String(idMod.briefTitle || idMod.officialTitle || "Untitled Study"),
      status: String(statusMod.overallStatus || "ACTIVE"),
      phases,
      sponsor: String(sponsorMod.name || "Unknown Sponsor"),
      sponsorClass: String(sponsorMod.class || "OTHER"),
      startDate: String(statusMod.startDateStruct?.date || ""),
      url: `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`,
    };
  }).filter((t: ActiveTrialItem) => Boolean(t.nctId));
}

async function fetchRecentPubMed(
  drug: string,
  indication: string
): Promise<RecentPaperItem[]> {
  const term = `"${drug}"[Title/Abstract] AND "${indication}"[Title/Abstract]`;
  const searchParams = new URLSearchParams({
    db: "pubmed",
    term,
    retmax: "5",
    sort: "pub+date",
    retmode: "json",
  });

  const searchRes = await fetch(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${searchParams.toString()}`,
    {
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 86400 },
    }
  );
  if (!searchRes.ok) return [];

  const searchJson = await searchRes.json();
  const ids: string[] = Array.isArray(searchJson?.esearchresult?.idlist)
    ? searchJson.esearchresult.idlist
    : [];
  if (ids.length === 0) return [];

  const summaryParams = new URLSearchParams({
    db: "pubmed",
    id: ids.join(","),
    retmode: "json",
  });

  const sumRes = await fetch(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?${summaryParams.toString()}`,
    {
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 86400 },
    }
  );
  if (!sumRes.ok) return [];

  const sumJson = await sumRes.json();
  const result = sumJson?.result || {};

  return ids
    .map((pmid) => {
      const item = result[pmid];
      if (!item) return null;
      return {
        pmid,
        title: String(item.title || "Untitled Publication").replace(/\.$/, ""),
        journal: String(item.fulljournalname || item.source || "PubMed"),
        pubDate: String(item.pubdate || ""),
        url: `https://pubmed.ncbi.nlm.nih.gov/${encodeURIComponent(pmid)}/`,
      };
    })
    .filter(Boolean) as RecentPaperItem[];
}
