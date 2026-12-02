import test from "node:test";
import assert from "node:assert/strict";
import {productFeedHandle,mergeProductFeed} from "../app/reeltap/product-index.mjs";
test("product index validates references, caps results and stays stable across backfill order",()=>{
  const a="gid://shopify/Metaobject/10",b="gid://shopify/Metaobject/2",c="gid://shopify/Metaobject/30";
  assert.equal(productFeedHandle("gid://shopify/Product/123"),"product-123");assert.throws(()=>productFeedHandle("bad"));
  assert.deepEqual(mergeProductFeed([a,b,a,"invalid"],c,true,2),[c,a]);assert.deepEqual(mergeProductFeed([a,b],a,false),[b]);assert.throws(()=>mergeProductFeed([],"bad",true));
});
