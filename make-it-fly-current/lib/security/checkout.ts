import "server-only";
import { observe } from "@/lib/security/events";
import { readRequestBody } from "@/lib/request-body";

export async function fixedCheckout(request:Request) {
  const params=new URL(request.url).searchParams;
  // A single annual unit is defined by the product. The form sends only a destination.
  try {
    if ([...params.keys()].every(key=>key==="next") && params.getAll("next").length<=1 &&
      (!request.body || !(await readRequestBody(request,256)).length)) return true;
  } catch { /* Unknown sizes and failures are not valid checkouts. */ }
  await observe("checkout_invalid",{headers:request.headers});
  return false;
}
