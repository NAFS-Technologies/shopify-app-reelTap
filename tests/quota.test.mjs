import test from "node:test";
import assert from "node:assert/strict";
import {parsePlanLimits,effectiveLimits,validUsage,utcMonth} from "../app/reeltap/quota.mjs";
const limits={imports:10,syncs:2,widgets:3,ugcUploads:0,aiRequests:null};
test("plan limits are explicit and default off",()=>{assert.equal(parsePlanLimits(""),null);const p=parsePlanLimits(JSON.stringify({basic:limits,pro:{...limits,imports:50}}));assert.equal(effectiveLimits(p,["basic","pro"]).imports,50);assert.equal(effectiveLimits(p,["basic"]).aiRequests,null);assert.throws(()=>effectiveLimits(p,["unknown"]));});
test("bad quotas and amounts cannot bypass the allowance",()=>{assert.throws(()=>parsePlanLimits(JSON.stringify({basic:{...limits,imports:-1}})));assert.throws(()=>parsePlanLimits('{"basic":{"imports":1}}'));assert.equal(validUsage("imports",0),false);assert.equal(validUsage("imports",201),false);assert.equal(validUsage("syncs",1),true);assert.equal(utcMonth(new Date("2027-01-01T00:00:00Z")),"2027-01");});
