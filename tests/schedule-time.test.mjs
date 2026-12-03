import test from "node:test";
import assert from "node:assert/strict";
import {scheduleInstant,localDay,isTimeZone} from "../app/reeltap/schedule-time.mjs";
test("shop-local dates use the configured time zone, including half-hour offsets",()=>{
 assert.equal(scheduleInstant("2026-12-04T09:00","Asia/Dhaka"),"2026-12-04T03:00:00.000Z");
 assert.equal(scheduleInstant("2026-12-04T09:00","Asia/Kolkata"),"2026-12-04T03:30:00.000Z");
 assert.equal(scheduleInstant("2026-12-04T09:00","UTC"),"2026-12-04T09:00:00.000Z");
 assert.equal(localDay("2026-12-03T19:00:00Z","Asia/Dhaka"),"2026-12-04");
 assert.equal(scheduleInstant("","UTC"),"");
});
test("DST transitions reject nonexistent and ambiguous wall times",()=>{
 assert.throws(()=>scheduleInstant("2026-03-08T02:30","America/New_York"),/does not exist/);
 assert.throws(()=>scheduleInstant("2026-11-01T01:30","America/New_York"),/occurs twice/);
 assert.equal(scheduleInstant("2026-07-01T09:00","America/New_York"),"2026-07-01T13:00:00.000Z");
 assert.equal(scheduleInstant("2026-12-01T09:00","America/New_York"),"2026-12-01T14:00:00.000Z");
});
test("invalid date and zone fail closed",()=>{
 assert.equal(isTimeZone("invalid-zone"),false);
 assert.throws(()=>scheduleInstant("2026-02-30T09:00","UTC"),/valid date/);
 assert.throws(()=>scheduleInstant("2026-12-04T09:00","invalid-zone"),/time zone/);
});
