#!/usr/bin/env node
/**
 * Daily live updater for tivrin/india-fresher-off-campus-jobs-2026
 * Fetches live, verified India fresher, off-campus & internship openings from
 * Tivrin's public MCP endpoint (https://tivrin.com/mcp/public), resolves clean
 * canonical https://tivrin.com/jobs/<slug> URLs, and regenerates README.md + data/jobs.json.
 *
 * Zero external dependencies — runs on Node 20+.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MCP_URL = "https://tivrin.com/mcp/public";
const USER_AGENT = "TivrinOpenSourceBoard/1.0 (+https://github.com/Tivrin/india-fresher-off-campus-jobs-2026)";

const MIN_TOTAL_JOBS = Number(process.env.MIN_JOBS || 150);
const RESOLVE_CONCURRENCY = 12;

const CATEGORIES = [
  {
    id: "software-ai",
    title: "Software Engineering & AI",
    anchor: "software-engineering--ai",
    blurb: "Backend, full-stack, frontend, mobile, DevOps, QA, security & AI engineering roles open to freshers and early-career graduates across India.",
    target: 65,
    maxPerEmployer: 3,
    queries: [
      { country: "IN", field: "software", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "software", experience_years: 0, posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", field: "software", experience_years: 0, posted_within_days: 30, limit: 25, offset: 50 },
      { country: "IN", field: "software", experience_years: 0, posted_within_days: 30, limit: 25, offset: 75 },
      { country: "IN", field: "frontend", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "devops", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "qa", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "security", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
    ],
  },
  {
    id: "data-analytics",
    title: "Data, Analytics & ML",
    anchor: "data-analytics--ml",
    blurb: "Data science, AI/ML, BI, SQL, Power BI, and analytics openings for graduates and 0–2 year candidates.",
    target: 55,
    maxPerEmployer: 3,
    queries: [
      { country: "IN", field: "data-science", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "data-science", experience_years: 0, posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", field: "data-science", experience_years: 0, posted_within_days: 30, limit: 25, offset: 50 },
      { country: "IN", field: "data-analytics", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "data-analytics", experience_years: 0, posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", field: "data-analytics", experience_years: 0, posted_within_days: 30, limit: 25, offset: 50 },
    ],
  },
  {
    id: "internships",
    title: "Internships",
    anchor: "internships",
    blurb: "Summer, winter, and off-cycle internships across software, data, product, finance, consulting, and engineering.",
    target: 60,
    maxPerEmployer: 2,
    isInternship: true,
    queries: [
      { country: "IN", job_type: "Internship", field: "software", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "IN", job_type: "Internship", field: "data-analytics", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "IN", job_type: "Internship", field: "data-science", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "IN", job_type: "Internship", field: "finance", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "IN", job_type: "Internship", field: "accounting", posted_within_days: 45, limit: 25, offset: 0 },
      { country: "IN", job_type: "Internship", posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", job_type: "Internship", posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", job_type: "Internship", posted_within_days: 30, limit: 25, offset: 50 },
    ],
  },
  {
    id: "finance-business",
    title: "Finance, CA, Accounting & Business",
    anchor: "finance-ca-accounting--business",
    blurb: "Finance, audit, FP&A, accounting, CA fresher, consulting, and product/business analyst roles across India.",
    target: 55,
    maxPerEmployer: 3,
    queries: [
      { country: "IN", field: "finance", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "finance", experience_years: 0, posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", field: "finance", experience_years: 0, posted_within_days: 30, limit: 25, offset: 50 },
      { country: "IN", field: "accounting", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "accounting", experience_years: 0, posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", field: "consulting", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "product", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
    ],
  },
  {
    id: "core-operations",
    title: "Core Engineering & Operations",
    anchor: "core-engineering--operations",
    blurb: "Mechanical, electrical, electronics, civil, manufacturing, supply chain, and operations graduate roles.",
    target: 50,
    maxPerEmployer: 3,
    queries: [
      { country: "IN", field: "mechanical", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "mechanical", experience_years: 0, posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", field: "electrical", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "electrical", experience_years: 0, posted_within_days: 30, limit: 25, offset: 25 },
      { country: "IN", field: "civil", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "supply-chain", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
      { country: "IN", field: "operations", experience_years: 0, posted_within_days: 30, limit: 25, offset: 0 },
    ],
  },
];

const JUNK_EMPLOYER_RE =
  /^(confidential|anonymous|unknown|n\/a|none|hiring for|client of|leading\s|reputed\s|candidate experience|hr[\s\-–]+talent|talent acquisition|career\s*portal|apply\s*now|job\s*seeker|walk[\s-]?in|home\s*\|)|\b(recruitment agency|placement services?|manpower|staffing solutions?|consultanc(?:y|ies)|quess corp|teamlease|adecco|randstad|kelly services|alliance recruitment|abc consultants|20four7va|careerjet|shine\.com|naukri|apna|jobbasket|workers town|ewor|jobgether)\b/i;

const SENIOR_TITLE_RE =
  /\b(director|vice president|\bvp\b|\bsvp\b|\bevp\b|\bavp\b|chief\s+\w+\s+officer|\bceo\b|\bcfo\b|\bcto\b|\bcoo\b|head of|principal|staff engineer|distinguished|architect|senior manager|general manager|regional manager|territory manager|sr\.?\s|senior\b|lead\b|manager\b|10\+|8\+|7\+|5\+)\b/i;

const ALLOWED_JUNIOR_OVERRIDE_RE =
  /\b(intern|internship|trainee|graduate|fresher|apprentice|articleship|assistant manager|associate|junior|entry[\s-]?level|campus|off[\s-]?campus)\b/i;

const OFF_TOPIC_TITLE_RE =
  /\b(bell attendant|receptionist|housekeeping|steward|waiter|chef|barista|beautician|salon|spa therapist|delivery boy|delivery partner|driver|security guard|telecaller|bpo voice|fun consultant|cook|cleaner|janitor|bouncer|peon|office boy|data entry operator|field collection|unpaid|volunteer|walk[\s-]?in interview)\b/i;

const SENIOR_EXP_RE =
  /\b([5-9]|1\d|2\d)\s*[–\-+]|lead level|director|executive/i;

function cleanEmployer(raw) {
  if (!raw || typeof raw !== "string") return "";
  let s = raw
    .replace(/^match me resume match\s*\|\s*/i, "")
    .replace(/^jobs?\s+at\s+/i, "")
    .replace(/\s*\|\s*careers?$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length > 52) {
    s = s.replace(/\s+(Private Limited|Pvt\.?\s*Ltd\.?|Limited|Inc\.?|LLC|LLP|Corporation|Corp\.?)$/i, "").trim();
  }
  return s;
}

function cleanTitle(raw) {
  if (!raw || typeof raw !== "string") return "";
  let s = raw
    .replace(/\s+/g, " ")
    .replace(/^[\-\|\s]+|[\-\|\s]+$/g, "")
    .trim();
  if (s.length > 78) {
    s = s.slice(0, 75).replace(/\s+\S*$/, "").trim() + "…";
  }
  return s;
}

function cleanLocation(raw, workMode) {
  if (!raw || typeof raw !== "string") return workMode === "Remote" ? "Remote (India)" : "India";
  let s = raw.replace(/\s+/g, " ").trim();
  if (s.length > 34) {
    const parts = s.split(",").map((x) => x.trim()).filter(Boolean);
    if (parts.length > 1) {
      s = `${parts[0]} +${parts.length - 1}`;
    } else {
      s = s.slice(0, 31).trim() + "…";
    }
  }
  if (workMode === "Remote" && !/remote/i.test(s)) {
    return `${s} (Remote)`;
  }
  if (workMode === "Hybrid" && !/hybrid/i.test(s) && s.length < 24) {
    return `${s} (Hybrid)`;
  }
  return s;
}

function formatDate(iso) {
  if (!iso || typeof iso !== "string") return "Recent";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00Z" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function escapeMd(text) {
  return String(text || "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .trim();
}

function normalizeKey(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

function isAcceptableJob(job, category) {
  const employer = cleanEmployer(job.employer);
  const title = cleanTitle(job.title);
  if (!employer || employer.length < 2 || employer.length > 65) return false;
  if (!title || title.length < 3) return false;
  if (JUNK_EMPLOYER_RE.test(employer)) return false;
  if (OFF_TOPIC_TITLE_RE.test(title)) return false;

  const exp = String(job.experience || "");
  if (SENIOR_EXP_RE.test(exp)) return false;

  if (!category.isInternship) {
    if (SENIOR_TITLE_RE.test(title) && !ALLOWED_JUNIOR_OVERRIDE_RE.test(title)) {
      return false;
    }
  } else {
    if (!/\b(intern|internship|trainee|apprentice|articleship|co-op|summer|winter)\b/i.test(title) && job.job_type !== "Internship") {
      return false;
    }
  }

  return true;
}

function scoreJob(job) {
  let score = 0;
  const days = typeof job.posted_days_ago === "number" ? job.posted_days_ago : 15;
  // Freshness dominates so today's openings appear right at the top
  score += Math.max(0, 35 - days) * 5;
  if (job.pay && !/pm internship/i.test(job.title || "")) score += 10;
  if (ALLOWED_JUNIOR_OVERRIDE_RE.test(job.title || "")) score += 6;
  if (/fresher|0[–-]1|0[–-]2|junior|intern/i.test(job.experience || "")) score += 5;
  if (/pm internship/i.test(job.title || "")) score -= 18;
  if (job.work_mode === "Remote") score += 4;
  return score;
}

async function callMcpSearch(args, attempt = 1) {
  try {
    const res = await fetch(MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: Math.floor(Math.random() * 1e6),
        method: "tools/call",
        params: { name: "search_jobs", arguments: args },
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data?.result?.structuredContent?.jobs || [];
  } catch (err) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1200 * attempt));
      return callMcpSearch(args, attempt + 1);
    }
    console.warn(`MCP query failed (${JSON.stringify(args)}): ${err.message}`);
    return [];
  }
}

async function resolveCanonicalUrl(jobId, attempt = 1) {
  const shortUrl = `https://tivrin.com/c/ai/${jobId}`;
  try {
    const res = await fetch(shortUrl, {
      method: "HEAD",
      redirect: "manual",
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(15000),
    });
    let loc = res.headers.get("location") || "";
    if (!loc && res.status === 405) {
      const resGet = await fetch(shortUrl, {
        method: "GET",
        redirect: "manual",
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(15000),
      });
      loc = resGet.headers.get("location") || "";
    }
    if (!loc) return null;
    const clean = loc.split("?")[0].trim();
    if (!clean.startsWith("https://tivrin.com/jobs/")) return null;
    return clean;
  } catch (err) {
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      return resolveCanonicalUrl(jobId, attempt + 1);
    }
    return null;
  }
}

async function mapConcurrent(items, limit, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

function buildReadme(sections, updatedIso) {
  const totalJobs = sections.reduce((sum, s) => sum + s.jobs.length, 0);
  const distinctEmployers = new Set(
    sections.flatMap((s) => s.jobs.map((j) => normalizeKey(j.employer)))
  ).size;
  const updatedHuman = new Date(updatedIso).toUTCString().replace("GMT", "UTC");

  const summaryRows = sections
    .map(
      (s) =>
        `| [${s.title}](#${s.anchor}) | **${s.jobs.length}** | ${s.blurb.split(".")[0]}. |`
    )
    .join("\n");

  const sectionBlocks = sections
    .map((s) => {
      const rows = s.jobs
        .map((j) => {
          const payText = j.pay ? escapeMd(j.pay) : "See listing";
          return `| **${escapeMd(j.employer)}** | ${escapeMd(j.title)} | ${escapeMd(j.location)} | ${payText} | ${escapeMd(j.posted_short)} | [Apply →](${j.url}) |`;
        })
        .join("\n");

      return `## ${s.title}

> ${s.blurb}

| Company | Role | Location | Pay / Stipend | Posted | Apply |
| :--- | :--- | :--- | :--- | :---: | :---: |
${rows}

<p align="right"><a href="#india-fresher-off-campus--internship-jobs-2026">↑ Back to top</a></p>`;
    })
    .join("\n\n---\n\n");

  return `<div align="center">

<a href="https://tivrin.com/go/github">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/tivrin/.github/main/profile/assets/tivrin-logo-white-2400.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/tivrin/.github/main/profile/assets/tivrin-logo-2400.png" />
    <img alt="Tivrin: AI Job Search & Hiring" src="https://raw.githubusercontent.com/tivrin/.github/main/profile/assets/tivrin-logo-on-ink-2400.png" width="220" />
  </picture>
</a>

# India Fresher, Off-Campus & Internship Jobs (2026)

**Apply to any job in 1 click. Never fill out a career portal again.**

Daily auto-updated list of **${totalJobs} live, verified India fresher, off-campus, and internship openings** across **${distinctEmployers} employers**, synced directly from official company career portals via [**Tivrin**](https://tivrin.com/go/github) (**500,000+ verified direct-employer roles across 34,000+ employers in 28 global markets**).

<p>
  <a href="https://chromewebstore.google.com/detail/ai-job-copilot-by-tivrin/lgbahmiopiikenffpkiddgokmfojeljo"><img src="https://img.shields.io/badge/Chrome_Extension-1--Click_Apply-111111?style=for-the-badge&logo=googlechrome&logoColor=FACC15" alt="Install Tivrin Chrome Extension" /></a>
  <a href="https://tivrin.com/off-campus"><img src="https://img.shields.io/badge/Browse_All_Jobs-tivrin.com-111111?style=for-the-badge&logo=safari&logoColor=FACC15" alt="Browse All Jobs on Tivrin" /></a>
  <a href="https://t.me/tivrinjobs"><img src="https://img.shields.io/badge/Telegram_Alerts-@tivrinjobs-111111?style=for-the-badge&logo=telegram&logoColor=38BDF8" alt="Telegram Job Alerts" /></a>
  <a href="https://apps.apple.com/in/app/id6831881624"><img src="https://img.shields.io/badge/iOS-App_Store-111111?style=for-the-badge&logo=apple&logoColor=white" alt="Tivrin iOS App" /></a>
  <a href="https://play.google.com/store/apps/details?id=com.highlisted.app"><img src="https://img.shields.io/badge/Android-Google_Play-111111?style=for-the-badge&logo=googleplay&logoColor=white" alt="Tivrin Android App" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Verified_Openings-${totalJobs}-16a34a?style=flat-square" alt="Verified Openings" />
  <img src="https://img.shields.io/badge/Updates-Daily_at_04:00_UTC-2563eb?style=flat-square" alt="Daily Auto Update" />
  <img src="https://img.shields.io/badge/Source-Tivrin_Live_MCP-111111?style=flat-square" alt="Tivrin Live MCP" />
</p>

</div>

> **Tip — Apply 10x faster:** Install the [**AI Job Copilot by Tivrin Chrome Extension**](https://chromewebstore.google.com/detail/ai-job-copilot-by-tivrin/lgbahmiopiikenffpkiddgokmfojeljo) to autofill Workday, Greenhouse, Lever, Ashby, Google Forms, and employer career portals in **1 click** from your saved resume profile. Star this repo to track fresh off-campus drives every morning!

**Query live roles & stated salaries directly inside Claude, ChatGPT, or Cursor (MCP):**

\`\`\`bash
claude mcp add --transport http tivrin-public https://tivrin.com/mcp/public
\`\`\`

---

## Live Board Overview

- **Last synced:** \`${updatedHuman}\`
- **Live verified roles in this README:** **${totalJobs}** across **${distinctEmployers}** employers
- **Explore full India + Global index:** [Off-Campus Drives](https://tivrin.com/off-campus) · [Internships](https://tivrin.com/internships) · [All 500,000+ Verified Roles](https://tivrin.com/jobs) · [Global Remote & UAE/GCC Board](https://github.com/Tivrin/global-remote-jobs-2026)

| Category | Open Roles | Focus |
| :--- | :---: | :--- |
${summaryRows}

---

## Prepare Before You Apply

- [**National Campus Leaderboard**](https://tivrin.com/colleges/leaderboard) — Explore verified campus placement hubs, off-campus drives, and top campus-hiring employers across India.
- [**ATS Resume Score & Tailor**](https://tivrin.com/tools/resume-score) — Check keyword fit and tailor your resume to any role before applying.
- [**CTC to In-Hand Salary Calculator**](https://tivrin.com/tools/salary-calculator) — Compare FY 2026–27 monthly in-hand pay across tax regimes, PF, and offers.
- [**Job Authenticity Checker**](https://tivrin.com/check) — Verify any job link, recruiter email, or offer letter against official employer career portals.
- [**Graded Job Simulations**](https://tivrin.com/simulations) & [**Domain Certifications**](https://tivrin.com/courses) — Earn verifiable skill proofs that stand out on fresher applications.
- [**2026 Hiring Pulse Report**](https://tivrin.com/reports/hiring-pulse-2026) · [**Download Mobile & Desktop Apps**](https://tivrin.com/download) · [**1-Click Browser Extension**](https://tivrin.com/extension)
- [**Global Visa Sponsor & Eligibility Checker**](https://tivrin.com/tools/visa-checker) — Look up US H-1B, UK Skilled Worker, and Singapore EP sponsors + 5-country eligibility.
- [**ATS Resume vs JD Match**](https://tivrin.com/tools/jd-match) — Grade resume-to-JD alignment and extract missing must-have skills.
- [**Global Offer Compare**](https://tivrin.com/tools/offer-compare) — Compare competing total compensation, RSU equity, and tax across currencies.
- [**100%-Remote Global Jobs Feed (10,700+ Roles)**](https://tivrin.com/feeds/generic-remote.xml) — Dedicated zero-auth XML feed of verified 100%-remote roles across 28 global markets.
- **MCP Server (\`tivrin-mcp-server 1.3.1\`, 9 Tools):** Connect \`https://tivrin.com/mcp/public\` or run \`npx -y github:Tivrin/tivrin-mcp-server\` ([Connector Guide](https://tivrin.com/connector)).
- [**Query Live Jobs in Claude, ChatGPT or Cursor (Zero-Auth MCP)**](https://tivrin.com/mcp/public) — Connect \`https://tivrin.com/mcp/public\` ([MCP setup & CLI](https://github.com/Tivrin/tivrin-mcp-server) · [Connector Guide](https://tivrin.com/connector)) with zero sign-in.

---

${sectionBlocks}

---

## How This Repository Stays Fresh

This repository refreshes automatically every day at **04:00 UTC (09:30 IST)** via GitHub Actions ([daily-update.yml](.github/workflows/daily-update.yml)) running [\`scripts/update_jobs.mjs\`](scripts/update_jobs.mjs):

1. Queries live verified India fresher, off-campus, and internship openings from [Tivrin's public MCP endpoint](https://tivrin.com/mcp/public).
2. Deduplicates cross-posted roles, filters out low-signal agencies, and balances employer diversity across all 5 career tracks.
3. Resolves and verifies every job's canonical \`https://tivrin.com/jobs/<slug>\` listing page.
4. Writes both this \`README.md\` and machine-readable [\`data/jobs.json\`](data/jobs.json).

Want real-time alerts the moment off-campus drives open? Join [**@tivrinjobs on Telegram**](https://t.me/tivrinjobs) or message [**@TivrinJobsBot**](https://t.me/TivrinJobsBot).

## Contributing & Community

Found a great off-campus drive or want to improve filtering? Read [CONTRIBUTING.md](CONTRIBUTING.md) or open an issue/PR.

<div align="center">

Built by [**Tivrin**](https://tivrin.com) · [Chrome Extension](https://chromewebstore.google.com/detail/ai-job-copilot-by-tivrin/lgbahmiopiikenffpkiddgokmfojeljo) · [iOS](https://apps.apple.com/in/app/id6831881624) · [Android](https://play.google.com/store/apps/details?id=com.highlisted.app) · [MCP Server](https://github.com/Tivrin/tivrin-mcp-server) · [LinkedIn](https://www.linkedin.com/company/tivrin) · [YouTube](https://www.youtube.com/@tivrin)

</div>
`;
}

async function main() {
  console.log("Fetching live India fresher, off-campus & internship openings from Tivrin MCP...");
  const globalSeenIds = new Set();
  const globalSeenPairs = new Set();
  const globalEmployerCounts = new Map();
  const selectedByCategory = [];

  for (const cat of CATEGORIES) {
    const rawPool = [];
    for (const q of cat.queries) {
      const jobs = await callMcpSearch(q);
      rawPool.push(...jobs);
    }

    const deduped = [];
    const localSeenIds = new Set();
    for (const job of rawPool) {
      if (!job || !job.job_id || localSeenIds.has(job.job_id) || globalSeenIds.has(job.job_id)) {
        continue;
      }
      if (!isAcceptableJob(job, cat)) continue;
      localSeenIds.add(job.job_id);
      deduped.push(job);
    }

    deduped.sort((a, b) => scoreJob(b) - scoreJob(a));

    const picked = [];
    const localEmployerCounts = new Map();
    const desiredBuffer = Math.ceil(cat.target * 1.15);

    for (const job of deduped) {
      if (picked.length >= desiredBuffer) break;
      const employer = cleanEmployer(job.employer);
      const title = cleanTitle(job.title);
      const empKey = normalizeKey(employer);
      const pairKey = `${empKey}::${normalizeKey(title)}`;

      if (globalSeenPairs.has(pairKey)) continue;
      if ((localEmployerCounts.get(empKey) || 0) >= cat.maxPerEmployer) continue;
      if ((globalEmployerCounts.get(empKey) || 0) >= 4) continue;

      globalSeenIds.add(job.job_id);
      globalSeenPairs.add(pairKey);
      localEmployerCounts.set(empKey, (localEmployerCounts.get(empKey) || 0) + 1);
      globalEmployerCounts.set(empKey, (globalEmployerCounts.get(empKey) || 0) + 1);

      picked.push({
        job_id: job.job_id,
        employer,
        title,
        location: cleanLocation(job.location, job.work_mode),
        work_mode: job.work_mode || null,
        job_type: job.job_type || null,
        experience: job.experience || null,
        pay: job.pay || null,
        posted_on: job.posted_on || null,
        posted_short: formatDate(job.posted_on),
      });
    }

    console.log(`Category "${cat.title}": pool=${rawPool.length}, candidates=${picked.length}`);
    selectedByCategory.push({ cat, picked });
  }

  const allPicked = selectedByCategory.flatMap((x) => x.picked);
  console.log(`Resolving canonical https://tivrin.com/jobs/<slug> URLs for ${allPicked.length} jobs (concurrency=${RESOLVE_CONCURRENCY})...`);

  const resolvedUrls = await mapConcurrent(allPicked, RESOLVE_CONCURRENCY, async (job) => {
    return resolveCanonicalUrl(job.job_id);
  });

  const urlMap = new Map();
  allPicked.forEach((job, i) => {
    if (resolvedUrls[i]) urlMap.set(job.job_id, resolvedUrls[i]);
  });

  const finalSections = selectedByCategory.map(({ cat, picked }) => {
    const valid = picked
      .filter((j) => urlMap.has(j.job_id))
      .slice(0, cat.target)
      .map((j) => ({ ...j, url: urlMap.get(j.job_id) }));
    return {
      id: cat.id,
      title: cat.title,
      anchor: cat.anchor,
      blurb: cat.blurb,
      jobs: valid,
    };
  });

  const totalFinal = finalSections.reduce((sum, s) => sum + s.jobs.length, 0);
  console.log(`Resolved ${totalFinal} live verified India jobs with canonical URLs.`);

  if (totalFinal < MIN_TOTAL_JOBS) {
    throw new Error(`Expected at least ${MIN_TOTAL_JOBS} verified jobs, got ${totalFinal}`);
  }

  const updatedIso = new Date().toISOString();
  const readme = buildReadme(finalSections, updatedIso);

  await fs.mkdir(path.join(ROOT, "data"), { recursive: true });
  await fs.writeFile(path.join(ROOT, "README.md"), readme, "utf8");
  await fs.writeFile(
    path.join(ROOT, "data", "jobs.json"),
    JSON.stringify(
      {
        updated_at: updatedIso,
        source: "https://tivrin.com/mcp/public",
        total_jobs: totalFinal,
        categories: finalSections.map((s) => ({
          id: s.id,
          title: s.title,
          count: s.jobs.length,
          jobs: s.jobs,
        })),
      },
      null,
      2
    ) + "\n",
    "utf8"
  );

  for (const s of finalSections) {
    console.log(`  - ${s.title}: ${s.jobs.length}`);
  }
  console.log("Successfully updated README.md and data/jobs.json.");
}

main().catch((err) => {
  console.error("Update failed:", err);
  process.exit(1);
});
