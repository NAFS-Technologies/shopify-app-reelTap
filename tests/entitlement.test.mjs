import test from "node:test";
import assert from "node:assert/strict";
import {subscriptionDecision,subscriptionMessage} from "../app/reeltap/entitlement.mjs";
test("billing enforcement is off by default",()=>{
  for(const status of ["development","unconfigured","unavailable","none","active"])assert.equal(subscriptionDecision(false,status),"allow");
});
test("only a confirmed subscription permits new paid actions when enforcement is on",()=>{
  assert.equal(subscriptionDecision(true,"active"),"allow");
  assert.equal(subscriptionDecision(true,"none"),"select_plan");
  assert.match(subscriptionMessage("select_plan"),/Settings/);
});
test("unknown or failed billing checks are not mistaken for missing subscriptions",()=>{
  for(const status of ["development","unconfigured","unavailable",undefined])assert.equal(subscriptionDecision(true,status),"unavailable");
  assert.match(subscriptionMessage("unavailable"),/existing storefront remains unchanged/);
});
