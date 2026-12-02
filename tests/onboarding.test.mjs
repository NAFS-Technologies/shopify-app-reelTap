import test from "node:test";
import assert from "node:assert/strict";
import {guideLocale,setupState} from "../app/reeltap/onboarding.mjs";
test("guide accepts supported locales only",()=>{assert.equal(guideLocale("bn"),"bn");assert.equal(guideLocale("xx"),"en")});
test("partial library cannot prove publication absence",()=>assert.deepEqual(setupState([{published:false,products:[]}],true,1,false,true),["done","verify","done","pending","pending"]));
test("full completed setup",()=>assert.deepEqual(setupState([{published:true,products:["1"]}],false,1,true,true),["done","done","done","confirmed","confirmed"]));
