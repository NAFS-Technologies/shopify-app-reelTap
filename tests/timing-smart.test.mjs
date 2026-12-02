import test from "node:test";
import assert from "node:assert/strict";
import {normalizeTiming,parseCaptions} from "../app/reeltap/timing.mjs";
import {normalizeRule,smartSelect} from "../app/reeltap/smart.mjs";
const product="gid://shopify/Product/12";
test("timed cue validation",()=>{const cue={product,start:1,end:5,x:50,y:40};assert.deepEqual(normalizeTiming([cue],[product]),[cue]);assert.throws(()=>normalizeTiming([{...cue,end:0}],[product]));assert.throws(()=>normalizeTiming([cue],[]));assert.throws(()=>normalizeTiming([{...cue,x:101}],[product]));});
test("WebVTT supports timestamps and rejects active markup",()=>{assert.deepEqual(parseCaptions("WEBVTT\n\n00:00:01.000 --> 00:00:05.250\nHello"),[{start:1,end:5.25,text:"Hello"}]);assert.throws(()=>parseCaptions("WEBVTT\n\n00:01.000 --> 00:02.000\n<script>"));assert.throws(()=>parseCaptions("invalid"));});
test("smart playlists select only published matches and sort by engagement",()=>{const videos=[{id:"1",handle:"a",published:true,playlist:"Skin",products:[product],importedAt:"2026-01-01"},{id:"2",handle:"b",published:true,playlist:"Skin",products:[],importedAt:"2026-01-02"},{id:"3",handle:"c",published:false,playlist:"Skin",products:[product],importedAt:"2026-01-03"}];assert.deepEqual(smartSelect(videos,normalizeRule("product",product)),["1"]);assert.deepEqual(smartSelect(videos,normalizeRule("label","skin")),["2","1"]);assert.deepEqual(smartSelect(videos,normalizeRule("trending",""),{a:10}),["1","2"]);});
