import test from "node:test";
import assert from "node:assert/strict";
import {captionTimestamp,readCaptionRows,writeCaptionRows,captionDraftError} from "../app/reeltap/caption-drafts.mjs";
test("visual caption typing keeps spaces and supports temporary blank fields",()=>{const rows=[{start:"0",end:"3",text:"Hello "}];const source=writeCaptionRows(rows);assert.ok(source.endsWith("Hello "));assert.equal(captionDraftError(source),"");assert.ok(captionDraftError(writeCaptionRows([{...rows[0],text:""}])));assert.ok(captionDraftError(writeCaptionRows([{...rows[0],start:""}])));});
test("visual caption timestamps preserve decimals without inventing missing values",()=>{assert.equal(captionTimestamp("1.125"),"00:00:01.125");assert.equal(captionTimestamp(""),"invalid");assert.equal(captionTimestamp("3."),"invalid");assert.deepEqual(readCaptionRows("WEBVTT\n\n00:00:01.125 --> 00:00:03.000\nHello world"),[{start:"1.125",end:"3",text:"Hello world"}]);});
