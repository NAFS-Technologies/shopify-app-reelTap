import test from "node:test";
import assert from "node:assert/strict";
import {normalizeRule,smartSelect} from "../app/reeltap/smart.mjs";
import {indexWindowQuery} from "../app/reeltap/index-window.mjs";
test("collection rules require valid collection and actual published member products",()=>{const c=normalizeRule("collection","gid://shopify/Collection/1");const v=[{id:"1",published:true,products:["a"],playlist:""},{id:"2",published:true,products:["b"],playlist:""},{id:"3",published:false,products:["a"],playlist:""}];assert.deepEqual(smartSelect(v,c,{},["a"]),["1"]);assert.deepEqual(smartSelect(v,c,{},[]),[]);assert.throws(()=>normalizeRule("collection","bad"));});
test("incremental scan bounds and overlap are stable",()=>{assert.equal(indexWindowQuery(null,"2027-01-01T00:00:00Z"),"updated_at:<='2027-01-01T00:00:00.000Z'");assert.match(indexWindowQuery("2027-01-01T00:00:00Z","2027-01-01T01:00:00Z"),/2026-12-31T23:59:00.000Z/);});
