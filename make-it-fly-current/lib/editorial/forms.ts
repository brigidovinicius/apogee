import { z } from "zod";
import { BLOG_CATEGORIES } from "@/lib/blog/shared";
import { parseVideoUrl } from "@/lib/blog/video";
import { readDiscovery } from "@/lib/opportunities/discovery";
import { isOpportunityCategory, type OpportunityCategory } from "@/lib/opportunities/types";

export const editorialId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function formValues(form: FormData, keys: readonly string[]) {
  return Object.fromEntries(keys.map((key) => {
    const value = form.get(key);
    return [key, typeof value === "string" ? value : ""];
  }));
}

const required = (length: number) => z.string().trim().min(1).max(length);
const optional = (length: number) => z.string().trim().max(length);
const url = required(2000).refine((value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
});
const date = optional(40).refine((value) => !value ||
  /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)
  && Number.isFinite(Date.parse(value))
  && new Date(`${value.slice(0, 10)}T12:00:00Z`).toISOString().slice(0, 10) === value.slice(0, 10));

const radarFields = {
  title: required(500),
  institution: required(500),
  officialSourceId: required(120),
  officialUrl: url,
  benefitType: required(50),
  applicantType: required(50),
  applicationRoute: required(70),
  opportunityStatus: z.enum(["open", "upcoming", "closed", "result_published"]),
  deadlineAt: date,
  deadlinePrecision: z.enum(["date_only", "exact_datetime", "continuous_flow", "not_informed"]),
  eventStartsAt: date,
  stateCode: optional(2),
  cityName: optional(120),
  requirementsText: optional(6000),
  amountText: optional(2000),
  evidenceExcerpt: required(4000),
};

export const radarDraftSchema = z.object({
  ...radarFields,
  isCourse: z.boolean(),
  nationallyEligible: z.boolean(),
  categories: z.array(z.custom<OpportunityCategory>(isOpportunityCategory)).min(1).max(30),
  discovery: z.json().transform(readDiscovery),
});

export function parseRadarDraft(form: FormData) {
  const { discovery } = formValues(form, ["discovery"]);
  if (discovery.length > 40_000) return null;
  try {
    const parsed = radarDraftSchema.safeParse({
      ...formValues(form, Object.keys(radarFields)),
      isCourse: form.get("isCourse") === "on",
      nationallyEligible: form.get("nationallyEligible") === "on",
      categories: [...new Set(form.getAll("categories"))],
      discovery: discovery ? JSON.parse(discovery) : {},
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const blogFields = {
  title: z.string().trim().min(5).max(140),
  slug: optional(90),
  excerpt: optional(400),
  body: z.string().max(60_000),
  category: z.enum(BLOG_CATEGORIES.map((entry) => entry.value)),
  seoTitle: optional(70),
  seoDescription: optional(160),
  focusKeyword: optional(80),
  videoUrl: optional(300).refine((value) => !value || Boolean(parseVideoUrl(value))),
};

export const blogDraftSchema = z.object({
  ...blogFields,
  featured: z.boolean(),
  seoNoIndex: z.boolean(),
});

export function parseBlogDraft(form: FormData) {
  const values = formValues(form, [...Object.keys(blogFields), "featured", "seoNoIndex"]);
  const parsed = blogDraftSchema.safeParse({
    ...values,
    featured: values.featured === "on",
    seoNoIndex: values.seoNoIndex === "on",
  });
  return { parsed, values: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.slice(0, key === "body" ? 60_000 : 500)])) };
}

export const pitchSchema = z.object({
  title: z.string().trim().min(5).max(140),
  source: url.or(z.literal("")),
  rationale: z.string().trim().min(10).max(4000),
});

export function parsePitch(form: FormData) {
  return pitchSchema.safeParse(formValues(form, ["title", "source", "rationale"]));
}
