import test from "node:test";
import assert from "node:assert/strict";
import {presetHandle,shiftItem,timeBuckets,moveCue,fitMedia,cueAtPlayhead,trimAtPlayhead,widgetDraftSignature,previewSelection} from "../app/reeltap/ux.mjs";
test("generated handles are URL-safe, bounded and avoid blank slugs",()=>{assert.equal(presetHandle("Café / New Arrivals","AB12"),"cafe-new-arrivals-ab12");assert.equal(presetHandle("বাংলা","9"),"widget-9");assert.ok(presetHandle("a".repeat(200),"z").length<=64);});
test("playlist order moves preserve every reference",()=>{assert.deepEqual(shiftItem(["a","b","c"],0,2),["b","c","a"]);assert.deepEqual(shiftItem(["a","b"],-1,0),["a","b"]);});
test("trend buckets are contiguous UTC complete days",()=>{const b=timeBuckets("2026-12-03T13:00:00Z");assert.equal(b.length,7);assert.equal(b[0].start.toISOString(),"2026-11-05T00:00:00.000Z");assert.equal(b[6].end.toISOString(),"2026-12-03T00:00:00.000Z");for(let i=1;i<b.length;i++)assert.equal(+b[i-1].end,+b[i].start);});
test("timeline moves and trims are bounded",()=>{const c={start:2,end:5,x:50,y:40,product:"p"};assert.deepEqual(moveCue(c,-10,10),{...c,start:0,end:3});assert.equal(moveCue(c,20,10).end,10);assert.equal(moveCue(c,-10,10,"end").end,2.1);assert.equal(moveCue(c,10,10,"start").start,4.9);});
test("video fitting preserves hotspot geometry for portrait and landscape",()=>{assert.deepEqual(fitMedia(300,500,1920,1080),{x:0,y:165.625,width:300,height:168.75});assert.deepEqual(fitMedia(300,500,300,500),{x:0,y:0,width:300,height:500});});

test("new and trimmed cues stay inside short videos",()=>{const cue=cueAtPlayhead(2,2,"p");assert.ok(cue.start<cue.end&&cue.end<=2);assert.equal(trimAtPlayhead(cue,0,2,"start").start,0);assert.equal(trimAtPlayhead(cue,20,2,"end").end,2);assert.equal(cueAtPlayhead(0,0,"p"),null);});

test("widget handle changes count as unsaved edits",()=>{assert.notEqual(widgetDraftSignature("Name","one",{}),widgetDraftSignature("Name","two",{}));});
test("playlist preview distinguishes pending, empty, errors and actual selected content",()=>{const videos=[{id:"video-1"}];assert.equal(previewSelection("p",videos,{playlist:"other",videos,error:""}).state,"loading");assert.equal(previewSelection("p",videos,{playlist:"p",videos:[],error:""}).state,"empty");assert.equal(previewSelection("p",videos,{playlist:"p",videos:[],error:"failed"}).state,"error");assert.deepEqual(previewSelection("p",[],{playlist:"p",videos,error:""}),{state:"ready",videos});});
