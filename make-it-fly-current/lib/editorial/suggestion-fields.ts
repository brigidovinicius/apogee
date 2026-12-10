import { z } from "zod";
import { taxonomy } from "@/lib/blog/corroboration.mjs";

export const suggestionSchema = z.object({
  title: z.string().trim().min(5).max(180),
  rationale: z.string().trim().min(10).max(4000),
  sourceUrl: z.string().trim().max(2000).refine(value => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password && !url.port;
    } catch {
      return false;
    }
  }),
  sourceDate: z.string().refine(value => {
    if (!value) return true;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value);
    return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
  }),
  topic: z.string().max(80).refine(value => !value || Boolean(blogTopic(value))),
});

export type SuggestionFields = z.infer<typeof suggestionSchema>;
export type SuggestionFormState = { message?: string; values?: SuggestionFields };

export function blogTopic(value: string) {
  const [category, subcategory, extra] = value.split(":");
  if (extra !== undefined || !Object.hasOwn(taxonomy, category)) return null;
  const details = taxonomy[category];
  if (subcategory !== undefined && !Object.hasOwn(details.subcategories, subcategory)) return null;
  return { category, subcategory: subcategory ?? null };
}
