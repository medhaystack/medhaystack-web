export interface FollowupTrialItem {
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
  activeTrials: FollowupTrialItem[];
  recentClosedTrials: FollowupTrialItem[];
  recentPapers: RecentPaperItem[];
}

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour in-memory cache
const landscapeCache = new Map<string, { expires: number; data: LiveLandscape }>();

const ACTIVE_STATUSES = new Set([
  "RECRUITING",
  "ACTIVE_NOT_RECRUITING",
  "ENROLLING_BY_INVITATION",
  "NOT_YET_RECRUITING",
]);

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
    return 'Glioblastoma OR Glioma OR "Brain Tumor"';
  }
  if (low.includes("parkinson")) {
    return "Parkinson";
  }
  if (low.includes("ckd") || low.includes("kidney")) {
    return '"Chronic Kidney Disease" OR Atherosclerosis OR Carotid';
  }
  if (low.includes("radiation pneumonitis")) {
    return '"Radiation Pneumonitis" OR "Radiation Injury"';
  }
  if (low.includes("coronary artery")) {
    return '"Coronary Artery Disease" OR Atherosclerosis';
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

  let activeTrials: FollowupTrialItem[] = [];
  let recentClosedTrials: FollowupTrialItem[] = [];
  let recentPapers: RecentPaperItem[] = [];

  if (drug && indication) {
    const [ctRes, pmRes] = await Promise.allSettled([
      fetchClinicalTrialsLandscape(drug, indication),
      fetchRecentPubMed(drug, indication),
    ]);

    if (ctRes.status === "fulfilled") {
      activeTrials = ctRes.value.activeTrials;
      recentClosedTrials = ctRes.value.recentClosedTrials;
    }
    if (pmRes.status === "fulfilled") recentPapers = pmRes.value;
  }

  const hasCommercialPhase23 = activeTrials.some(
    (t) =>
      t.sponsorClass === "INDUSTRY" &&
      /(PHASE2|PHASE3|PHASE 2|PHASE 3)/i.test(t.phases)
  );

  let landscapeStatus: LiveLandscape["landscapeStatus"] = "ORPHANED_SIGNAL";
  let landscapeLabel = "Orphaned Candidate · Zero Active Trials";

  if (hasCommercialPhase23) {
    landscapeStatus = "ACTIVE_COMMERCIAL_PIPELINE";
    landscapeLabel = "Active Commercial Phase 2/3 Pipeline";
  } else if (activeTrials.length > 0) {
    landscapeStatus = "ACTIVE_EARLY_VALIDATION";
    landscapeLabel = `Active Academic / Early Validation (${activeTrials.length} trial${activeTrials.length === 1 ? "" : "s"})`;
  } else if (recentClosedTrials.length > 0) {
    landscapeLabel = `No Active Trials · ${recentClosedTrials.length} Recent Closed/Terminated`;
  }

  const data: LiveLandscape = {
    drug,
    indication,
    checkedAt: new Date().toISOString(),
    landscapeStatus,
    landscapeLabel,
    activeTrials,
    recentClosedTrials,
    recentPapers,
  };

  landscapeCache.set(cacheKey, { expires: Date.now() + CACHE_TTL_MS, data });
  return data;
}

async function fetchClinicalTrialsLandscape(
  drug: string,
  indication: string
): Promise<{ activeTrials: FollowupTrialItem[]; recentClosedTrials: FollowupTrialItem[] }> {
  const condQuery = expandConditionForCtGov(indication);
  const params = new URLSearchParams({
    "query.intr": drug,
    "query.term": condQuery,
    sort: "LastUpdatePostDate:desc",
    pageSize: "12",
  });

  const res = await fetch(`https://clinicaltrials.gov/api/v2/studies?${params.toString()}`, {
    signal: AbortSignal.timeout(5000),
    next: { revalidate: 3600 },
  });
  if (!res.ok) return { activeTrials: [], recentClosedTrials: [] };

  const json = await res.json();
  const studies = Array.isArray(json?.studies) ? json.studies : [];

  const parsed: FollowupTrialItem[] = studies
    .map((s: any) => {
      const idMod = s?.protocolSection?.identificationModule || {};
      const statusMod = s?.protocolSection?.statusModule || {};
      const designMod = s?.protocolSection?.designModule || {};
      const sponsorMod = s?.protocolSection?.sponsorCollaboratorsModule?.leadSponsor || {};
      const nctId = String(idMod.nctId || "");
      const phases =
        Array.isArray(designMod.phases) && designMod.phases.length > 0
          ? designMod.phases.join(", ")
          : "N/A";

      return {
        nctId,
        title: String(idMod.briefTitle || idMod.officialTitle || "Untitled Study"),
        status: String(statusMod.overallStatus || "UNKNOWN"),
        phases,
        sponsor: String(sponsorMod.name || "Unknown Sponsor"),
        sponsorClass: String(sponsorMod.class || "OTHER"),
        startDate: String(statusMod.startDateStruct?.date || ""),
        url: `https://clinicaltrials.gov/study/${encodeURIComponent(nctId)}`,
      };
    })
    .filter((t: FollowupTrialItem) => Boolean(t.nctId));

  const activeTrials = parsed.filter((t) => ACTIVE_STATUSES.has(t.status)).slice(0, 6);
  const recentClosedTrials = parsed
    .filter((t) => !ACTIVE_STATUSES.has(t.status))
    .slice(0, 5);

  return { activeTrials, recentClosedTrials };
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
      next: { revalidate: 3600 },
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
      next: { revalidate: 3600 },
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
