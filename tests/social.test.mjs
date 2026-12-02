import test from "node:test";
import assert from "node:assert/strict";
import {parseSocial,instagramUsername,uniqueLinks} from "../app/reeltap/social.mjs";
test("normalizes Instagram without changing case-sensitive shortcode",()=>assert.deepEqual(parseSocial("https://instagram.com/reel/AbC_123/?igsh=foo"),{platform:"instagram",externalId:"AbC_123",permalink:"https://www.instagram.com/reel/AbC_123/"}));
test("normalizes TikTok without losing numeric ID",()=>assert.equal(parseSocial("https://www.tiktok.com/@brand/video/1234567890123456789?x=1").externalId,"1234567890123456789"));
test("rejects unsupported or spoofed URLs",()=>{for(const u of ["https://instagram.com.evil.test/reel/ABC/","https://instagram.com@evil.test/reel/ABC/","http://instagram.com/reel/ABC/","https://www.instagram.com/p/ABC/","https://vm.tiktok.com/ABC/","https://instagram.com:444/reel/ABC/"])assert.throws(()=>parseSocial(u));});
test("validates username and batches",()=>{assert.equal(instagramUsername("@Brand.Name"),"brand.name");assert.throws(()=>instagramUsername("a){id}"));assert.deepEqual(uniqueLinks("a\na\nb"),["a","b"]);assert.throws(()=>uniqueLinks(Array(26).fill("a").join("\n")));});
