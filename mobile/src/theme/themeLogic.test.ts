/**
 * Run: cd mobile && ./node_modules/.bin/sucrase-node src/theme/themeLogic.test.ts
 * (sucrase ships with Metro; no jest config exists in this repo yet.)
 */
import assert from "node:assert/strict";
import { nextScheme, parseStoredMode, resolveScheme, shouldApplyHydrated } from "./themeLogic";

// Explicit choice always wins over the OS, both ways.
assert.equal(resolveScheme("dark", "light"), "dark");
assert.equal(resolveScheme("light", "dark"), "light");
// System follows the OS; unknown OS values fall back to light.
assert.equal(resolveScheme("system", "dark"), "dark");
assert.equal(resolveScheme("system", "light"), "light");
assert.equal(resolveScheme("system", null), "light");

// A switch tap flips, and flipping twice returns to the start.
assert.equal(nextScheme("dark"), "light");
assert.equal(nextScheme(nextScheme("dark")), "dark");

// Persisted value round-trips; junk in storage is ignored, not painted.
assert.equal(parseStoredMode("dark"), "dark");
assert.equal(parseStoredMode("light"), "light");
assert.equal(parseStoredMode("system"), "system");
assert.equal(parseStoredMode("blue"), null);
assert.equal(parseStoredMode(null), null);

// Hydration applies the stored mode only when the user has not already
// toggled this session (the race that used to revert an early tap).
assert.equal(shouldApplyHydrated(false, "dark"), true);
assert.equal(shouldApplyHydrated(true, "dark"), false);
assert.equal(shouldApplyHydrated(false, null), false);

console.log("themeLogic: all assertions passed");
