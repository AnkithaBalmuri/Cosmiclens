import test from "node:test";
import assert from "node:assert/strict";
import { geocode, parsePlaces } from "../src/lib/geocoding.ts";

globalThis.window = globalThis;

test("parses GeoJSON coordinates and ignores invalid features", () => {
  const places = parsePlaces({ features: [
    { geometry: { coordinates: [77, 12] }, properties: { name: "Observatory", city: "City" } },
    { geometry: { coordinates: [500, 0] }, properties: {} }
  ] });
  assert.equal(places.length, 1);
  assert.deepEqual(places[0], { latitude: 12, longitude: 77, place: "Observatory, City", city: "City" });
});

test("cancels an already aborted search", async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(geocode(new URLSearchParams({ q: "aborted" }), false, controller.signal), { name: "AbortError" });
});

test("reports provider failure without returning fake results", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false });
  try {
    await assert.rejects(geocode(new URLSearchParams({ q: "failure" }), false, new AbortController().signal),
      /temporarily unavailable/);
  } finally { globalThis.fetch = original; }
});

test("caches a successful reverse lookup", async () => {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return { ok: true, json: async () => ({ features: [{ geometry: { coordinates: [1, 2] }, properties: { name: "Place" } }] }) };
  };
  try {
    const params = new URLSearchParams({ lat: "2", lon: "1" });
    const signal = new AbortController().signal;
    const first = await geocode(params, true, signal);
    const second = await geocode(params, true, signal);
    assert.deepEqual(first, second);
    assert.equal(calls, 1);
  } finally { globalThis.fetch = original; }
});
