import test from "node:test";
import assert from "node:assert/strict";
import {rankProducts,searchTerms} from "../app/reeltap/suggest.mjs";
const products=[{id:"a",title:"COSRX Snail Mucin 96",vendor:"COSRX",skus:["SN-96"]},{id:"b",title:"Rice Toner",vendor:"I'm From",skus:["RT100"]},{id:"c",title:"Random product",vendor:"Other",skus:[]}];
test("suggestions favor name or SKU references and omit unrelated products",()=>{assert.equal(rankProducts("Using COSRX Snail Mucin 96 today",products)[0].id,"a");assert.equal(rankProducts("new RT100",products)[0].id,"b");assert.equal(rankProducts("hello unrelated",products).length,0);});
test("search terms are bounded and omit generic words",()=>{assert.deepEqual(searchTerms("Shop the new COSRX serum and COSRX"),["cosrx","serum"]);assert.ok(searchTerms(Array.from({length:40},(_,i)=>"term"+i).join(" ")).length<=12);});
