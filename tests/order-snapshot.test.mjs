import test from "node:test";
import assert from "node:assert/strict";
import {retainedAmount,snapshotDecision} from "../app/reeltap/order-snapshot.mjs";
import {taggedLines,hasTaggedLine} from "../app/reeltap/analytics-core.mjs";
const now=Date.parse("2026-12-02T12:00:00Z");
const paid={updated_at:"2026-12-02T11:00:00Z",financial_status:"paid",line_items:[]};
const existing={sourceUpdatedAt:new Date("2026-12-02T10:00:00Z")};
test("snapshot ordering ignores duplicate, stale and invalid timestamps",()=>{
  assert.equal(snapshotDecision(paid,null,now),"replace");
  assert.equal(snapshotDecision(paid,existing,now),"replace");
  assert.equal(snapshotDecision(paid,{sourceUpdatedAt:new Date(paid.updated_at)},now),"ignore");
  assert.equal(snapshotDecision(paid,{sourceUpdatedAt:new Date(now)},now),"ignore");
  assert.equal(snapshotDecision({...paid,updated_at:"bad"},existing,now),"ignore");
});
test("refunded, cancelled, test and redacted orders cannot restore stale sales",()=>{
  assert.equal(snapshotDecision({...paid,financial_status:"refunded"},existing,now),"clear");
  assert.equal(snapshotDecision({...paid,financial_status:"refunded"},null,now),"clear");
  assert.equal(snapshotDecision({...paid,cancelled_at:paid.updated_at},existing,now),"cancel");
  for(const state of [{redacted:true},{cancelled:true}])assert.equal(snapshotDecision(paid,state,now),"ignore");
  assert.equal(snapshotDecision({...paid,test:true},existing,now),"ignore");
});
test("partially paid orders require an existing paid order record",()=>{
  for(const financial_status of ["partially_paid","pending"]){
    assert.equal(snapshotDecision({...paid,financial_status},null,now),"ignore");
    assert.equal(snapshotDecision({...paid,financial_status},existing,now),"replace");
  }
});
test("partially refunded snapshot arriving first can prevent stale paid restoration",()=>{
  assert.equal(snapshotDecision({...paid,financial_status:"partially_refunded"},null,now),"replace");
});
test("prorates line discount in integer micros and rejects invalid quantities",()=>{
  assert.equal(retainedAmount(10000000n,5000000n,3,2),16666667n);
  assert.equal(retainedAmount(10000000n,5000000n,3,0),0n);
  assert.equal(retainedAmount(10000000n,0n,3,4),null);
});
test("tagged order edits use current quantities, not original quantities",()=>{
  const properties=[{name:"_reeltap_video",value:"shopify-"+"a".repeat(32)},{name:"_reeltap_widget",value:"block_1"}];
  const line={properties,price:"10.00",quantity:3,current_quantity:2,total_discount:"5.00"};
  const order={currency:"USD",line_items:[line,{...line,current_quantity:0}]};
  assert.equal(hasTaggedLine({currency:"USD",line_items:[{...line,current_quantity:0}]}),true);
  assert.equal(hasTaggedLine({line_items:[null,{properties:[]}]}),false);
  assert.equal(taggedLines(order)[0].amountMicros,16666667n);
  assert.equal(taggedLines(order)[0].quantity,2);
  assert.deepEqual(taggedLines({currency:"USD",line_items:[{...line,current_quantity:4}]}),[]);
});
