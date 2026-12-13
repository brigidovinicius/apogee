import "server-only";
import { cache } from "react";
import { communityAccess } from "@/lib/billing/community-store";
import { visibleTool } from "@/lib/toolbox/visibility";
import { getSql } from "@/lib/members/db";

const unavailable = { ferramentas: false };

export const publishedResourceAvailability = cache(async () => {
  try {
    const sql = getSql();
    const [state] = await sql<{ ferramentas: boolean }[]>`select
      exists(select 1 from member_tool t join member_tool_category c on c.id=t.category_id
        where t.status='published' and c.status='published' and ${visibleTool(sql)}) as ferramentas`;
    return state ?? unavailable;
  } catch {
    return unavailable;
  }
});

export const memberResourceAvailability = cache(async (id: string, role: "member" | "admin") => {
  try {
    const authorized = role === "admin" || (await communityAccess(id, process.env.STRIPE_MODE !== "test")).active;
    if (!authorized) return unavailable;
    return await publishedResourceAvailability();
  } catch {
    return unavailable;
  }
});
