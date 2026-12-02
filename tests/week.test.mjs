import test from "node:test";
import assert from "node:assert/strict";
import {closedWeek} from "../app/reeltap/week.mjs";
test("closed UTC week on Monday",()=>{const w=closedWeek(new Date("2026-11-30T00:00:00Z"));assert.equal(w.week,"2026-11-23");assert.equal(w.end.toISOString(),"2026-11-30T00:00:00.000Z")});
test("closed UTC week on Sunday",()=>{assert.equal(closedWeek(new Date("2026-12-06T23:59:59Z")).week,"2026-11-23")});
test("invalid reporting date fails",()=>assert.throws(()=>closedWeek(new Date("invalid"))));
