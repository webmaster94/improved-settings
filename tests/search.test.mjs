import test from "node:test";
import assert from "node:assert/strict";
import { matches } from "../scripts/search.js";

test("matches word middles, accents, arbitrary word order, and literal regex characters", () => {
  assert(matches("Automatic Token Rotation", "tation"));
  assert(matches("Automatic Token Rotation", "rotation automatic"));
  assert(matches("Café + target (NPC)", "cafe (npc)"));
  assert(!matches("Automatic Token Rotation", ".*"));
  assert(!matches("Automatic Token Rotation", "rotation dragons"));
});
