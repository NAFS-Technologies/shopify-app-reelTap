import test from "node:test";
import assert from "node:assert/strict";
import {vttFromSegments,extractVisionText} from "../app/reeltap/ai-core.mjs";
import {parseCaptions} from "../app/reeltap/timing.mjs";
test("timestamp captions use actual provider timings and sanitize markup",()=>{const text=vttFromSegments([{start:1.1,end:3.25,text:"<b>hello</b>"},{start:-1,end:3,text:"bad"}]);assert.equal(parseCaptions(text).length,1);assert.match(text,/00:00:01\.100 --> 00:00:03\.250/);assert.ok(!text.includes("<"));assert.throws(()=>vttFromSegments([]));});
test("vision extraction accepts only completed assistant text output",()=>{assert.equal(extractVisionText({status:"completed",output:[{type:"message",content:[{type:"output_text",text:"Product A"}]}]}),"Product A");assert.throws(()=>extractVisionText({status:"incomplete",output:[]}));});
