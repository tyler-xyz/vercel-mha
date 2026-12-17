// Run: node --experimental-strip-types lib/chat-hours.check.ts
import assert from "node:assert";
// @ts-expect-error node needs the .ts extension to run this file directly
import { isChatOpen } from "./chat-hours.ts";

// December is EST (UTC-5), July is EDT (UTC-4). 12/17/2026 is a Thursday.
assert.equal(isChatOpen(new Date("2026-12-17T18:59:00Z")), false, "Thu 1:59 PM closed");
assert.equal(isChatOpen(new Date("2026-12-17T19:00:00Z")), true, "Thu 2:00 PM open");
assert.equal(isChatOpen(new Date("2026-12-18T02:59:00Z")), true, "Thu 9:59 PM open");
assert.equal(isChatOpen(new Date("2026-12-18T03:00:00Z")), false, "Thu 10:00 PM closed");
assert.equal(isChatOpen(new Date("2026-12-19T20:00:00Z")), false, "Sat 3 PM closed");
assert.equal(isChatOpen(new Date("2026-07-15T18:00:00Z")), true, "Wed 2 PM in summer open");
assert.equal(isChatOpen(new Date("2026-07-15T17:59:00Z")), false, "Wed 1:59 PM in summer closed");
console.log("chat-hours ok");
