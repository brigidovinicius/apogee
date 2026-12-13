// Server and CLI only. Trust the operator's private review file, never a form or manifest field.
import { createHash } from "node:crypto";
import { isGitHubRepository } from "./repositories.mjs";

// Temporary editorial holds, keyed by the SHA-256 of the normalized GitHub URL.
// Keep the private catalogue out of this public repository.
export const heldRepositoryHashes = Object.freeze([
  "617968a26cb18f0dc670fbe767508cb59a402fa95fe50ce5c96767ae291a04d1",
]);

function onHold(url) {
  return heldRepositoryHashes.includes(createHash("sha256").update(url.toLowerCase().replace(/\/+$/, "")).digest("hex"));
}

const requiredChecks = ["origin", "dependencies", "installation", "artifacts", "permissions", "isolation"];
const day = 86_400_000;
const sha256 = /^[a-f0-9]{64}$/;

/** @param {string} url */
export function isGitHubSource(url) {
  const { hostname:host, pathname } = new URL(url);
  if (["github.com", "www.github.com"].includes(host) && pathname === "/") return false;
  return /(?:^|\.)(?:github\.com|githubusercontent\.com|githubassets\.com|github\.dev)$/.test(host);
}

/** @typedef {{url: string, name: string, description: string, conditions: string | null}} Card */
/** @param {Card} card */
export function securityFingerprint(card) {
  const fields = [new URL(card.url).href, card.name, card.description, card.conditions];
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

// Bind the reviewed files as well as the tag. GitHub asset IDs change on replacement.
export function releaseFingerprint(release) {
  const assets = release.assets.map(asset => [
    asset.node_id, asset.name, asset.size, asset.updated_at, asset.digest ?? null,
  ]).sort(([a], [b]) => a.localeCompare(b, "en"));
  const fields = [release.node_id, release.tag_name, release.updated_at, assets];
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

function receiptIssue(review) {
  if (!review) return "security_review_missing";
  if (review.decision !== "approved" || review.unresolved !== 0 ||
      requiredChecks.some(check => review.checks?.[check] !== true)) return "security_review_pending";
  if (typeof review.nodeId !== "string" || !/^[a-zA-Z0-9_+=/-]{4,128}$/.test(review.nodeId) ||
      typeof review.commit !== "string" || !/^[a-f0-9]{40}$/.test(review.commit) ||
      typeof review.evidenceSha256 !== "string" || !sha256.test(review.evidenceSha256)) return "security_evidence_invalid";
  const release = review.release;
  if (release !== null && (typeof release?.tag !== "string" || !release.tag ||
      typeof release.commit !== "string" || !/^[a-f0-9]{40}$/.test(release.commit) ||
      typeof release.metadataSha256 !== "string" || !sha256.test(release.metadataSha256))) return "security_release_invalid";
  const time = Date.parse(review.checkedAt);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== review.checkedAt ||
      time > Date.now() || Date.now() - time >= day) return "security_review_expired";
  return null;
}

async function verifyIdentity(url, review, signal) {
  const path = new URL(url).pathname;
  const api = "https://api.github.com/repos" + path;
  const options = { redirect: "error", cache: "no-store", signal, credentials: "omit" };
  try {
    const response = await fetch(api, options);
    if (!response.ok) return "github_unavailable";
    const repo = await response.json();
    if (repo.node_id !== review.nodeId || repo.full_name?.toLowerCase() !== path.slice(1).toLowerCase() ||
        repo.private !== false || repo.archived !== false || repo.disabled !== false || repo.fork !== false) {
      return "github_identity_changed";
    }
    // GitHub defaults to the latest commits on the default branch. No supplied ref or redirect.
    const latest = await fetch(api + "/commits?per_page=1", options);
    if (!latest.ok) return "github_unavailable";
    const commits = await latest.json();
    if (!Array.isArray(commits) || commits[0]?.sha !== review.commit) return "github_commit_changed";
    // A clean default branch can coexist with a vulnerable release.
    if (review.release === null) {
      const list = await fetch(api + "/releases?per_page=1", options);
      if (!list.ok) return "github_unavailable";
      const rows = await list.json();
      return Array.isArray(rows) && rows.length === 0 ? null : "github_release_changed";
    }
    const latestRelease = await fetch(api + "/releases/latest", options);
    if (!latestRelease.ok) return "github_unavailable";
    const release = await latestRelease.json();
    if (release.tag_name !== review.release.tag || releaseFingerprint(release) !== review.release.metadataSha256) {
      return "github_release_changed";
    }
    const ref = encodeURIComponent("refs/tags/" + release.tag_name);
    const tag = await fetch(api + "/commits?sha=" + ref + "&per_page=1", options);
    if (!tag.ok) return "github_unavailable";
    const tagged = await tag.json();
    return Array.isArray(tagged) && tagged[0]?.sha === review.release.commit ? null : "github_release_changed";
  } catch {
    return "github_unavailable";
  }
}

// A current commit alert invalidates even an otherwise complete operator review.
// No personal data, catalogue labels or credentials are sent to OSV.
async function checkCommits(checked, reviews, signal) {
  const targets = [];
  for (const [key, issue] of checked) {
    if (issue) continue;
    const { commit, release } = reviews[key];
    targets.push({ key, commit });
    if (release && release.commit !== commit) targets.push({ key, commit:release.commit });
  }
  if (!targets.length) return;
  try {
    const response = await fetch("https://api.osv.dev/v1/querybatch", {
      method:"POST", redirect:"error", cache:"no-store", credentials:"omit", signal,
      headers:{ "Content-Type":"application/json" },
      body:JSON.stringify({ queries:targets.map(({ commit }) => ({ commit })) }),
    });
    const { results } = response.ok ? await response.json() : {};
    if (!Array.isArray(results) || results.length !== targets.length) throw Error("Incomplete OSV response");
    results.forEach((row, index) => {
      if (!row || Array.isArray(row) || typeof row !== "object" ||
          Object.keys(row).some(k => !["vulns", "next_page_token"].includes(k)) ||
          ("vulns" in row && !Array.isArray(row.vulns))) throw Error("Invalid OSV result");
      if (row.vulns?.length || row.next_page_token) checked.set(targets[index].key, "osv_commit_alert");
    });
  } catch {
    for (const { key } of targets) checked.set(key, "osv_unavailable");
  }
}

/**
 * Check before taking SQL locks. Recheck the exact card and expiry under the lock.
 * @param {Card[]} cards
 */
export async function prepareRepositoryReviews(cards) {
  let reviews;
  try {
    reviews = JSON.parse(process.env.APOGEE_TOOLBOX_SECURITY_REVIEWS ?? "{}");
  } catch {
    reviews = null;
  }
  const checked = new Map();
  const started = Date.now();
  const signal = AbortSignal.timeout(30_000);
  for (const card of cards) {
    const url = new URL(card.url).href;
    if (!isGitHubRepository(url) || onHold(url)) continue;
    const key = securityFingerprint(card);
    const review = reviews?.[key];
    if (!receiptIssue(review) && !checked.has(key)) {
      checked.set(key, await verifyIdentity(url, review, signal));
    }
  }
  await checkCommits(checked, reviews, signal);
  /** @param {Card} card */
  return function issue(card) {
    if (!isGitHubSource(card.url)) return null;
    if (onHold(new URL(card.url).href)) return "security_hold";
    if (!isGitHubRepository(new URL(card.url).href)) return "github_root_required";
    const key = securityFingerprint(card);
    const invalid = receiptIssue(reviews?.[key]);
    if (invalid) return invalid;
    if (!checked.has(key) || Date.now() - started >= 60_000) return "github_recheck_required";
    return checked.get(key);
  };
}
