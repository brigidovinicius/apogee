import { readActionModel } from "@/lib/action-model";

export const dynamic = "force-dynamic";

// Public appearance only. Changing it still requires the authenticated admin action.
export async function GET() {
  return Response.json({ model: await readActionModel() }, {
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
