import test from "node:test";
import assert from "node:assert/strict";
import {validateUploadInput,validStagedTarget,UGC_MAX_BYTES} from "../app/reeltap/ugc-upload-core.mjs";
test("customer uploads are size and MIME bounded",()=>{assert.doesNotThrow(()=>validateUploadInput("test.mp4","video/mp4",UGC_MAX_BYTES));assert.throws(()=>validateUploadInput("test.mp4","video/mp4",UGC_MAX_BYTES+1));assert.throws(()=>validateUploadInput("x.exe","application/octet-stream",20));assert.throws(()=>validateUploadInput("bad\nname","video/mp4",1));});
test("staged upload destinations cannot be arbitrary hosts",()=>{assert.ok(validStagedTarget("https://shopify-staged-uploads.storage.googleapis.com/x"));assert.ok(!validStagedTarget("https://storage.googleapis.com.evil.test/x"));assert.ok(!validStagedTarget("http://storage.googleapis.com/x"));});
