import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { checkArtifacts,inspectContent } from "../scripts/security-artifacts.mjs";

test("artifact inspection fails closed on missing assets, split canaries, public config and rendered secrets",async t=>{
  const root=await mkdtemp(join(tmpdir(),"apogee-synthetic-"));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const marker=randomUUID();
  const env={BETTER_AUTH_SECRET:marker};
  await assert.rejects(checkArtifacts(root,env));
  for (const folder of [".next/static",".next/server/app","public"])
    await mkdir(join(root,folder),{recursive:true});
  const bundle=join(root,".next/static/example.js");
  await writeFile(bundle,"x".repeat(65526)+marker);
  await assert.rejects(checkArtifacts(root,env),error=>!error.message.includes(marker));
  await writeFile(bundle,"ok");
  assert.equal((await checkArtifacts(root,env)).assets,1);
  await assert.rejects(checkArtifacts(root,{NEXT_PUBLIC_PRIVATE_KEY:marker}));
  await writeFile(join(root,".next/server/app/page.rsc"),marker);
  await assert.rejects(checkArtifacts(root,env));
  await writeFile(join(root,".next/server/app/page.rsc"),"ok");
  await writeFile(join(root,"public/.env.production"),"");
  await assert.rejects(checkArtifacts(root,env));
  assert.throws(()=>inspectContent("sk_"+"live_"+"X".repeat(25)));
});
