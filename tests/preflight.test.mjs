import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
const script=fileURLToPath(new URL("../scripts/release-preflight.mjs",import.meta.url));
const valid={SHOPIFY_API_KEY:"fixture-key",SHOPIFY_API_SECRET:"fixture-secret-value",SHOPIFY_APP_URL:"https://example.invalid",DATABASE_URL:"file:/data/reeltap.sqlite",REELTAP_SYNC_SECRET:"a".repeat(32)};
function check(config,env,expected,needle){
  const cwd=mkdtempSync(join(tmpdir(),"reeltap-preflight-"));
  try{
    writeFileSync(join(cwd,"shopify.app.toml"),config);
    const r=spawnSync(process.execPath,[script],{cwd,env:{PATH:process.env.PATH||"",...env},encoding:"utf8"});
    if(r.error)throw r.error;
    const output=r.stdout+r.stderr;
    assert.equal(r.status,expected,output);
    assert.ok(output.includes(needle),output);
    assert.ok(!output.includes("fixture-secret-value"),"preflight must not print secrets");
  }finally{rmSync(cwd,{recursive:true,force:true});}
}
test("production preflight rejects an unlinked app",()=>check('client_id = ""\n',{},1,"client_id is not linked"));
test("production preflight accepts complete fixture settings",()=>check('client_id = "fixture-key"\n',valid,0,"Required runtime settings present"));
test("billing enforcement requires configured pricing",()=>check('client_id = "fixture-key"\n',{...valid,REELTAP_ENFORCE_SUBSCRIPTION:"true"},1,"Enable pricing before enforcing subscriptions"));
test("incomplete provider credentials are detected without leaking secrets",()=>check('client_id = "fixture-key"\n',{...valid,TIKTOK_CLIENT_KEY:"fixture"},1,"TikTok configuration is incomplete"));
