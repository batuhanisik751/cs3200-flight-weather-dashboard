import { describe, expect, it } from "vitest";
import { DATASETS } from "./contract";
import { convertCell, parseCsvText, parseDataset } from "./csv";

const Q3 = DATASETS.q3_tail_rotation;

const GOOD_Q3 = [
  "day_type,leg_of_day,planes,avg_dep_delay_min,worst_dep_delay_min",
  "Weather delay 45+ min on 1st flight,1,887,195.1,1964",
  "Weather delay 45+ min on 1st flight,2,756,115.1,1412",
  "No weather delay on 1st flight,1,7210,5.2,3339",
].join("\r\n");

describe("parseCsvText", () => {
  it("handles quotes, escaped quotes, CRLF, a BOM and a trailing newline", () => {
    const rows = parseCsvText('﻿a,b\r\n"x, y","say ""hi"""\r\n');
    expect(rows).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
    ]);
  });
});

describe("convertCell", () => {
  it("reads NULL and empty cells as null", () => {
    expect(convertCell("NULL", "int")).toBeNull();
    expect(convertCell("", "text")).toBeNull();
  });
  it("parses numbers and dates", () => {
    expect(convertCell("1,234", "int")).toBe(1234);
    expect(convertCell("19.45", "dec")).toBe(19.45);
    expect(convertCell("2026-01-25 00:00:00", "date")).toBe("2026-01-25");
    expect(convertCell("1/5/2026", "date")).toBe("2026-01-05");
  });
  it("rejects values that don't fit the type", () => {
    expect(convertCell("abc", "dec")).toBeUndefined();
    expect(convertCell("Jan 25", "date")).toBeUndefined();
  });
});

describe("parseDataset", () => {
  it("accepts a correct sample CSV", () => {
    const res = parseDataset(GOOD_Q3, Q3.columns, "data/q3_tail_rotation.csv");
    expect(res.status).toBe("connected");
    if (res.status !== "connected") return;
    expect(res.rows).toHaveLength(3);
    expect(res.rows[0]).toEqual({ day_type: "Weather delay 45+ min on 1st flight", leg_of_day: 1, planes: 887, avg_dep_delay_min: 195.1, worst_dep_delay_min: 1964 });
  });

  it("ignores extra columns, column order and header case", () => {
    const csv = "Planes,EXTRA,leg_of_day,day_type,worst_dep_delay_min,avg_dep_delay_min\n10,x,1,Normal,30,4.5\n";
    const res = parseDataset(csv, Q3.columns, "data/q3_tail_rotation.csv");
    expect(res.status).toBe("connected");
  });

  it("rejects a CSV with a missing column and names it", () => {
    const csv = GOOD_Q3.replace("worst_dep_delay_min", "worst_delay");
    const res = parseDataset(csv, Q3.columns, "data/q3_tail_rotation.csv");
    expect(res).toEqual({ status: "error", message: "data/q3_tail_rotation.csv is missing the column worst_dep_delay_min." });
  });

  it("rejects a non-numeric value in a number column", () => {
    const csv = GOOD_Q3.replace("115.1", "n/a");
    const res = parseDataset(csv, Q3.columns, "data/q3_tail_rotation.csv");
    expect(res.status).toBe("error");
    if (res.status === "error") expect(res.message).toContain("avg_dep_delay_min");
  });

  it("rejects an empty file and a header with no rows", () => {
    expect(parseDataset("", Q3.columns, "f.csv").status).toBe("error");
    expect(parseDataset(GOOD_Q3.split("\r\n")[0], Q3.columns, "f.csv").status).toBe("error");
  });
});
