import { describe, expect, it } from "vitest";
import { amazonInternshipLinks, normalizeAmazonInternship } from "../lib/ingestion/amazon-internships";
import { normalizeEditorialRound } from "../lib/ingestion/editorial-rounds";
import { jobPostingUrl, jobSource } from "../lib/ingestion/job-sources";
import { publicationIssue } from "../lib/ingestion/publication";
import type { OfficialSource } from "../lib/ingestion/types";

const amazonUrl = "https://www.amazon.jobs/en/jobs/10590270/software-development-engineer-intern";
const amazonSource = source("amazon-brasil-estagios", amazonUrl);
function source(id: string, url: string, extraDomains: string[] = []): OfficialSource {
  return {
    id, baseUrl: url, name: id, institutionName: id, institutionAcronym: "", sourceType: "corporate_organizer",
    listingUrls: [url], active: true, allowedDomains: [new URL(url).hostname, ...extraDomains],
    allowedPathPrefixes: ["/"], extractionMode: "html", audienceScope: [],
    geographicScope: [], categories: ["carreira"], priority: 75,
  };
}

const internship = `
  <title>Software Development Engineer Intern - Job ID: 10590270 | Amazon.jobs</title>
  <h1>Software Development Engineer Intern</h1>
  <a href="/applicant/jobs/10590270/apply">Apply now</a>
  <section><h2>Basic Qualifications</h2><p>Currently enrolled in a bachelor’s degree.</p></section>
  <section><h2>Job details</h2><div class="location">BRA, SP, Sao Paulo</div></section>
`;

describe("new opportunity sources", () => {
  it("accepts a verified Brazilian technical internship without inventing a deadline", () => {
    const job = normalizeAmazonInternship(internship, amazonUrl, amazonSource)!;
    expect(job.deadlinePrecision).toBe("not_informed");
    expect(job.deadlineAt).toBeUndefined();
    expect(job.countryCode).toBe("BR");
    expect(publicationIssue(job, amazonSource)).toBeNull();
    expect(normalizeAmazonInternship(internship.replace("Apply now", "Learn more"), amazonUrl, amazonSource)).toBeNull();
    expect(normalizeAmazonInternship(internship.replace("BRA, SP", "USA, CA"), amazonUrl, amazonSource)).toBeNull();
    expect(normalizeAmazonInternship(internship.replace("/10590270/apply", "/10590271/apply"), amazonUrl, amazonSource)).toBeNull();
  });

  it("limits Amazon discovery to the profile, Brazil and matching identifiers", () => {
    const row = { country_code: "BR", title: "Software Intern", id_icims: "10590270", job_path: new URL(amazonUrl).pathname };
    expect(amazonInternshipLinks(JSON.stringify({ hits: 5, jobs: [
      row, row, { ...row, country_code: "US" }, { ...row, title: "Software Engineer" }, { ...row, id_icims: "10590271" },
    ] })).map(item => item.url)).toEqual([amazonUrl]);
    expect(() => amazonInternshipLinks(JSON.stringify({ error: true, hits: 0, jobs: [] }))).toThrow();
  });

  it("accepts both official Workwize hosts without widening other tenants", () => {
    const eu = "https://job-boards.eu.greenhouse.io/workwize/jobs/5042891101";
    expect(jobPostingUrl("jobs-workwize", eu)).toBe(true);
    expect(jobPostingUrl("jobs-workwize", eu.replace("workwize", "nortal"))).toBe(false);
    expect(jobPostingUrl("jobs-nortal", eu.replace("workwize", "nortal"))).toBe(false);
    expect(jobSource("jobs-workwize").allowedDomains).toContain("job-boards.eu.greenhouse.io");
  });

  it("reads an EDISS reschedule and requires international eligibility", () => {
    const url = "https://www.master-ediss.eu/admission/";
    const programme = source("erasmus-mundus-ediss-2027", url);
    const html = `<p>All applicants are welcome to apply regardless of nationality.</p>
      <p>The application round with Erasmus Mundus Scholarships for the 7th EDISS intake
      (academic year September 2027 – August 2029) will open on 16 November 2026 at 8:00 am Helsinki time and close on
      13 January 2027 at 3:00 pm Helsinki time.</p><a href="https://opintopolku.fi/konfo/en/koulutus/example">Apply</a>`;
    const result = normalizeEditorialRound(html, url, programme, new Date("2026-11-26"))!;
    expect(result.deadlineAt).toBe("2027-01-13T13:00:00.000Z");
    expect(result.opportunityStatus).toBe("open");
    expect(normalizeEditorialRound(html.replace("7th", "8th"), url, programme)).toBeNull();
    expect(normalizeEditorialRound(html.replace("regardless of nationality", "with an EU passport"), url, programme)).toBeNull();
  });

  it("updates Cosmo using its organizer website and preserves the application URL", () => {
    const url = "https://www.cosmohacks.com/";
    const programme = source("cosmo-hacks-2026", url, ["cosmohacks.devpost.com"]);
    const html = `<p>Build from December 19, 2026 at 10:00 AM CST through January 18, 2027 at 4:00 PM CST.
      Registration stays open until the submission deadline.</p><h3>Can international students participate?</h3><p>Yes.</p>
      <a href="https://cosmohacks.devpost.com/">Register</a>`;
    const result = normalizeEditorialRound(html, url, programme, new Date("2026-11-26"))!;
    expect(result.deadlineAt).toBe("2027-01-18T22:00:00.000Z");
    expect(result.sourcePageUrl).toBe("https://cosmohacks.devpost.com/");
    expect(result.evidenceJson.deadline_at.source_url).toBe(url);
  });
});
