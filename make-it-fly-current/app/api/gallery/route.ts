import { listCommunityPhotos, uploadCommunityPhoto } from "@/lib/gallery";

import { observe } from "@/lib/security/events";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return listCommunityPhotos(request);
}

export async function POST(request: Request) {
  const result=await uploadCommunityPhoto(request);
  if (!result.ok) await observe("upload_denied",{headers:request.headers});
  return result;
}
