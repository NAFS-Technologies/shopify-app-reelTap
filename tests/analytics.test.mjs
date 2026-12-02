import test from "node:test";
import assert from "node:assert/strict";
import {normalizeEvent,taggedLines} from "../app/reeltap/analytics-core.mjs";
const video="shopify-"+"a".repeat(32),widget="block_1";
const properties=[{name:"_reeltap_video",value:video},{name:"_reeltap_widget",value:widget}];
test("event validation rejects malformed, excess and revenue events",()=>{
  const event={id:"evt-1",kind:"watch",video,widget,amount:15};
  assert.equal(normalizeEvent(event).amount,15);
  for(const bad of [{kind:"revenue"},{amount:301},{video:"x"},{widget:"<script>"},{id:""}])assert.equal(normalizeEvent({...event,...bad}),null);
});
test("only tagged merchandise is attributed, with exact decimal discount arithmetic",()=>{
  const result=taggedLines({currency:"USD",line_items:[{properties,price:"19.99",quantity:2,discount_allocations:[{amount:"3.15"}]},{properties:[],price:"100",quantity:1},{properties,price:"2.50",quantity:1,total_discount:"0.10"}]});
  assert.deepEqual(result,[{video,widget,currency:"USD",amountMicros:39230000n,quantity:3}]);
});
test("currency isolation and malformed line values",()=>{
  assert.equal(taggedLines({currency:"USD",line_items:[{properties,price:"nan",quantity:1}]}).length,0);
  assert.equal(taggedLines({currency:"USD",line_items:[{properties,price:"1.00",quantity:1,total_discount:"2.00"}]})[0].amountMicros,0n);
});
