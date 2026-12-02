import test from "node:test";
import assert from "node:assert/strict";
import {sampleTimes,coverScore} from "../app/reeltap/frames.mjs";
test("sample times stay within the original duration",()=>{const times=sampleTimes(10);assert.equal(times.length,6);assert.ok(times.every(t=>t>0&&t<10));assert.throws(()=>sampleTimes(Infinity));assert.throws(()=>sampleTimes(1,7));});
test("cover scoring penalizes clipped frames",()=>{const black=new Uint8ClampedArray(16),balanced=new Uint8ClampedArray([30,30,30,255,180,180,180,255,180,180,180,255,30,30,30,255]);assert.ok(coverScore(balanced,2,2)>coverScore(black,2,2));assert.throws(()=>coverScore(black,3,3));});
