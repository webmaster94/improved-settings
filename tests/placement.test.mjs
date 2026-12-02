import test from "node:test";
import assert from "node:assert/strict";
import { canAdopt, placementFor, shouldPlace } from "../scripts/placement.js";

test("placement respects mode, first placement, a manual move, and windows open before Settings", () => {
  const fresh = { source: {}, oncePending: true };
  assert.equal(shouldPlace(fresh, "off"), false);
  assert.equal(shouldPlace(fresh, "once"), true);
  assert.equal(shouldPlace({ ...fresh, oncePending: false }, "once"), false);
  assert.equal(shouldPlace({ ...fresh, oncePending: false }, "follow"), true);
  for (const mode of ["once", "follow"]) {
    assert.equal(shouldPlace({ ...fresh, userMoved: true }, mode), false);
    assert.equal(shouldPlace({ ...fresh, source: null }, mode), false);
  }
});

test("adoption accepts only a newly launched app and always excludes document sheets", () => {
  class Expected {}
  const app = new Expected();
  const pending = { type: Expected, event: { eventPhase: 2 }, existing: new Set() };
  assert.equal(canAdopt(app, pending), true);
  assert.equal(canAdopt({}, pending), false);
  assert.equal(canAdopt(app, { ...pending, existing: new Set([app]) }), false);
  assert.equal(canAdopt({ rendered: true }, { ...pending, type: null }), false);
  assert.equal(canAdopt({ document: {} }, { ...pending, type: null }), false);
  assert.equal(canAdopt(app, { ...pending, event: { eventPhase: 0 } }), false);
  assert.equal(canAdopt({}, { ...pending, type: null, event: { eventPhase: 0 } }), false);
  assert.equal(canAdopt(app, { ...pending, type: null, event: { eventPhase: 0 }, picker: { picker: app } }), true);
  assert.equal(canAdopt(app, { ...pending, type: null, picker: { picker: {} } }), false);
  assert.equal(canAdopt(app, { ...pending, type: null, picker: { picker: app }, pickerBefore: app }), false);
});

test("placement uses the side with more room and keeps the natural size", () => {
  const viewport = { width: 1920, height: 1080 };
  const child = { width: 650, height: 900 };
  assert.deepEqual(placementFor({ left: 20, right: 800, top: 60 }, child, viewport),
    { side: "right", left: 812, top: 60 });
  assert.deepEqual(placementFor({ left: 1100, right: 1880, top: 500 }, child, viewport),
    { side: "left", left: 438, top: 172 });
  assert.equal(placementFor({ left: 240, right: 1020, top: 20 }, child, { width: 1280, height: 720 }), null);
  assert.equal(placementFor({ left: 240, right: 1020, top: 20 }, { ...child, height: 550 }, { width: 1280, height: 720 }), null);
  assert.equal(placementFor({ left: 20, right: 800, top: 60 }, child, { width: 1920, height: 700 }), null);
});

test("nested placement uses the immediate launcher and offsets when neither side fits", () => {
  const child = { width: 540, height: 450 };
  const viewport = { width: 1920, height: 950 };
  assert.deepEqual(placementFor({ left: 1122, right: 1722, top: 75 }, child, viewport, { nested: true }),
    { side: "left", left: 570, top: 75 });
  assert.deepEqual(placementFor({ left: 420, right: 1020, top: 75 }, child, { ...viewport, width: 1300 }, { nested: true }),
    { side: "offset", left: 452, top: 107 });
});
