import assert from "node:assert/strict";
import test from "node:test";
import { stato } from "./orari.ts";

const casi = [
  ["mercoledì a pranzo", "2027-01-13T12:00+01:00", "Aperto, chiude alle 15:00"],
  ["mercoledì, apertura esatta", "2027-01-13T11:00+01:00", "Aperto, chiude alle 15:00"],
  ["mercoledì, chiusura esatta", "2027-01-13T15:00+01:00", "Chiuso, apre alle 17:00"],
  ["pausa del pomeriggio", "2027-01-13T16:00+01:00", "Chiuso, apre alle 17:00"],
  ["domenica a pranzo", "2027-01-17T12:00+01:00", "Chiuso, apre alle 17:00"],
  ["sabato dopo la chiusura", "2027-01-16T22:30+01:00", "Chiuso, apre domani alle 17:00"],
  ["lunedì dopo la chiusura salta il martedì", "2027-01-11T22:00+01:00", "Chiuso, apre mercoledì alle 11:00"],
  ["martedì normale", "2027-01-12T12:00+01:00", "Chiuso, apre domani alle 11:00"],
  ["martedì di festa", "2026-12-29T12:00+01:00", "Aperto, chiude alle 15:00"],
  ["ultimo martedì di festa", "2027-01-05T21:59+01:00", "Aperto, chiude alle 22:00"],
  ["Natale", "2026-12-25T12:00+01:00", "Chiuso, apre domani alle 11:00"],
  ["ora legale", "2027-07-14T09:00Z", "Aperto, chiude alle 15:00"],
  ["visita da un altro fuso", "2027-01-13T20:30-05:00", "Chiuso, apre alle 11:00"],
];

for (const [nome, quando, atteso] of casi) test(nome, () => assert.equal(stato(new Date(quando)).testo, atteso));

test("avviso feste fino al 10 gennaio incluso", () => {
  assert.equal(stato(new Date("2027-01-10T23:59+01:00")).feste, true);
  assert.equal(stato(new Date("2027-01-11T00:00+01:00")).feste, false);
});
