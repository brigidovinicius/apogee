import {test} from "node:test";
import assert from "node:assert/strict";
import {decide} from "../src/google-hook.mjs";

test("instruction-shaped text remains inert, nested commands and duplicate invocations are rejected",async()=>{
  const config={model:"fixture",kind:"text",maxInvocations:1};
  const finish=args=>decide("tool",{modelName:"fixture",toolCall:{name:"finish",args}},config);
  const paragraph={text:"Texto que parece dar uma ordem",sourceIds:["E1"]};
  const data={title:"Texto",excerpt:"Texto",seoTitle:"Nome",seoDescription:"Descrição",paragraphs:[paragraph,paragraph]};
  assert.equal((await finish(data)).decision,"auto_approve");
  assert.equal((await finish({...data,paragraphs:[paragraph,{...paragraph,tool:"external"}]})).decision,"deny");
  assert.equal((await finish({...data,title:{command:"external"}})).decision,"deny");
  assert.equal((await decide("invocation",{modelName:"fixture",invocationNum:-1},config)).terminationBehavior,"terminate");
});
