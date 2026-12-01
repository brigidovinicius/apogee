import assert from "node:assert/strict";
import { test } from "node:test";
import { opportunityLoader } from "./helpers/load-opportunity-module.mjs";

test("a failed Radar dismissal can be retried without confirming or revalidating before the write", async () => {
  const route = "/membros/oportunidades/para-voce";
  const calls = [];
  let failWrite = true;
  const load = opportunityLoader({
    "next/cache": { revalidatePath: path => calls.push(["revalidate", path]) },
    "@/lib/members/dal": {
      requireSignedInMember: async path => {
        assert.equal(path, route);
        return { id: "test-member" };
      },
    },
    "@/lib/opportunities/radar-preference-store": {
      dismissRadarOpportunity: async (memberId, opportunityId) => {
        calls.push(["dismiss", memberId, opportunityId]);
        if (failWrite) throw new Error("synthetic database failure");
      },
    },
  });
  const { dismissRecommendation } = load("app/membros/oportunidades/para-voce/actions.ts");
  const form = new FormData();
  form.set("opportunityId", "invalid");
  assert.deepEqual(await dismissRecommendation(null, form), { kind: "error", opportunityId: "" });
  assert.deepEqual(calls, []);

  form.set("opportunityId", "radar-test-event");
  form.set("memberId", "spoofed-member");
  const failure = await dismissRecommendation(null, form);
  assert.deepEqual(failure, { kind: "error", opportunityId: "radar-test-event" });
  assert.deepEqual(calls, [["dismiss", "test-member", "radar-test-event"]]);

  failWrite = false;
  assert.deepEqual(await dismissRecommendation(failure, form), { kind: "dismissed", opportunityId: "radar-test-event" });
  assert.deepEqual(calls.slice(1), [["dismiss", "test-member", "radar-test-event"], ["revalidate", route]]);
});
