import test from "node:test";
import assert from "node:assert/strict";
import {embedHealth,healthDue} from "../app/reeltap/social-health.mjs";
test("provider errors are not assumed to mean a removed video",()=>{assert.equal(embedHealth(404,null,"instagram"),"provider_unavailable");assert.equal(embedHealth(403,null,"instagram"),"unverified");assert.equal(embedHealth(429,null,"tiktok"),"unverified");assert.equal(embedHealth(200,{html:"<iframe>",provider_name:"TikTok"},"tiktok"),"embed_available");assert.equal(embedHealth(200,{html:"x",provider_name:"Instagram"},"tiktok"),"unverified");assert.equal(healthDue("invalid",100),true);assert.equal(healthDue("1970-01-01T00:00:00.000Z",100),false);});
