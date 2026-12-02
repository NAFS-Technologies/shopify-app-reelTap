import test from "node:test";
import assert from "node:assert/strict";
import {createLimiter,validPublicToken,validShopDomain} from "../app/reeltap/rate.mjs";
test("rate limits are isolated, bounded and reset at window boundary",()=>{const take=createLimiter(2,100,2);assert.equal(take("a",0),true);assert.equal(take("a",0),true);assert.equal(take("a",1),false);assert.equal(take("b",2),true);assert.equal(take("c",3),false);assert.equal(take("c",100),true);});
test("public identifiers cannot introduce arbitrary keys",()=>{assert.ok(validPublicToken("a".repeat(43)));assert.ok(!validPublicToken("a".repeat(44)));assert.ok(validShopDomain("demo-shop.myshopify.com"));assert.ok(!validShopDomain("demo.myshopify.com.evil.test"));assert.ok(!validShopDomain("a".repeat(64)+".myshopify.com"));});
