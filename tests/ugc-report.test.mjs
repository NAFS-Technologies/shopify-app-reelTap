import test from "node:test";
import assert from "node:assert/strict";
import {submissionName,validSubmissionToken,eligibleLink} from "../app/reeltap/ugc-core.mjs";
import {csvCell,csvRows,percentChange} from "../app/reeltap/report.mjs";
test("submission intake validates expiry, revocation and quota",()=>{assert.equal(validSubmissionToken("x".repeat(43)),true);assert.equal(validSubmissionToken("x"),false);assert.equal(eligibleLink({expiresAt:new Date(200),count:199,revoked:false},100),true);assert.equal(eligibleLink({expiresAt:new Date(200),count:200,revoked:false},100),false);assert.equal(eligibleLink({expiresAt:new Date(200),count:0,revoked:true},100),false);assert.throws(()=>submissionName(""));});
test("CSV export quotes values and prevents spreadsheet formula injection",()=>{assert.equal(csvCell('x"y'),'"x""y"');assert.equal(csvCell("=1+1"),"\"'=1+1\"");assert.equal(csvRows([["a","b"]]),'"a","b"\r\n');assert.equal(percentChange(120,100),20);assert.equal(percentChange(2,0),null);});
