import { expect, test } from "vitest";
import { simulate } from "../src/app/simulator";

test("partial credit, stable ties and mandatory conflicts at zero weight", () => {
  const rows = [
    { url: "a", cells: ["Unsupported", "Supported"] },
    { url: "b", cells: ["Unknown", "Partial"] },
    { url: "c", cells: ["Supported", "Partial"] },
  ];
  expect(simulate(rows, [true, false], [0, 80])).toEqual([
    { url: "b", conflict: false, score: 50 },
    { url: "c", conflict: false, score: 50 },
    { url: "a", conflict: true, score: 100 },
  ]);
  expect(rows.map((r) => r.url)).toEqual(["a", "b", "c"]);
  expect(
    simulate(rows, [false, false], [0, 0]).every((r) => r.score === null),
  ).toBe(true);
});
