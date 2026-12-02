import test from "node:test";
import assert from "node:assert/strict";
import {taggedLines} from "../app/reeltap/analytics-core.mjs";
test("separates products tagged to the same video",()=>{const properties=[{name:"_reeltap_video",value:"shopify-"+"a".repeat(32)},{name:"_reeltap_widget",value:"block-1"}];const r=taggedLines({currency:"USD",line_items:[{properties,product_id:123,price:"10",quantity:1},{properties,product_id:456,price:"20",quantity:1}]});assert.equal(r.length,2);assert.equal(r[0].productId,"gid://shopify/Product/123");assert.equal(r[1].amountMicros,20000000n);});
