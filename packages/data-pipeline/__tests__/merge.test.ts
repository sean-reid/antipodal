import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hasData, lastDateWithData, mergeMonth } from "../src/merge.js";
import type { DayEntry, MonthlyData } from "../src/transform.js";
import { writeMonthlyFiles } from "../src/upload.js";

const filled = (value: number): DayEntry[] => [
	{ t1: value, p1: value, t2: value, p2: value },
	{ t1: value, p1: value, t2: value, p2: value },
];
const empty = (): DayEntry[] => [
	{ t1: null, p1: null, t2: null, p2: null },
	{ t1: null, p1: null, t2: null, p2: null },
];

describe("hasData", () => {
	it("is true when a grid point has a temperature or a pressure", () => {
		expect(hasData([{ t1: 1, p1: null, t2: null, p2: null }])).toBe(true);
		expect(hasData([{ t1: null, p1: 1, t2: null, p2: null }])).toBe(true);
	});

	it("ignores antipode values, matching the range endpoint", () => {
		expect(hasData([{ t1: null, p1: null, t2: 1, p2: 1 }])).toBe(false);
	});
});

describe("mergeMonth", () => {
	it("keeps days the incoming window does not cover", () => {
		const existing: MonthlyData = {
			days: { "2026-07-01": filled(1), "2026-07-02": filled(2) },
		};
		const incoming: MonthlyData = { days: { "2026-07-31": filled(31) } };

		const merged = mergeMonth(existing, incoming, 2);

		expect(Object.keys(merged.days)).toEqual(["2026-07-01", "2026-07-02", "2026-07-31"]);
		expect(merged.days["2026-07-01"]).toEqual(filled(1));
	});

	it("replaces a day when the incoming one has data", () => {
		const existing: MonthlyData = { days: { "2026-07-01": filled(1) } };
		const incoming: MonthlyData = { days: { "2026-07-01": filled(9) } };

		expect(mergeMonth(existing, incoming, 2).days["2026-07-01"]).toEqual(filled(9));
	});

	it("never replaces a day that has data with an empty one", () => {
		const existing: MonthlyData = { days: { "2026-07-01": filled(1) } };
		const incoming: MonthlyData = { days: { "2026-07-01": empty() } };

		expect(mergeMonth(existing, incoming, 2).days["2026-07-01"]).toEqual(filled(1));
	});

	it("fills an empty day once data arrives", () => {
		const existing: MonthlyData = { days: { "2026-07-01": empty() } };
		const incoming: MonthlyData = { days: { "2026-07-01": filled(1) } };

		expect(mergeMonth(existing, incoming, 2).days["2026-07-01"]).toEqual(filled(1));
	});

	it("drops existing days built for a different grid size", () => {
		const existing: MonthlyData = { days: { "2026-07-01": [...filled(1), ...filled(1)] } };
		const incoming: MonthlyData = { days: { "2026-07-02": filled(2) } };

		expect(Object.keys(mergeMonth(existing, incoming, 2).days)).toEqual(["2026-07-02"]);
	});

	it("returns the incoming month when nothing exists yet", () => {
		const incoming: MonthlyData = { days: { "2026-07-02": filled(2), "2026-07-01": empty() } };

		expect(Object.keys(mergeMonth(null, incoming, 2).days)).toEqual(["2026-07-01", "2026-07-02"]);
	});
});

describe("lastDateWithData", () => {
	it("skips trailing days that are empty", () => {
		const month: MonthlyData = {
			days: { "2026-08-01": filled(1), "2026-08-02": filled(2), "2026-08-03": empty() },
		};

		expect(lastDateWithData(month)).toBe("2026-08-02");
	});

	it("returns null for a month with no data", () => {
		expect(lastDateWithData({ days: { "2026-08-01": empty() } })).toBeNull();
	});
});

describe("writeMonthlyFiles", () => {
	it("merges into the month file already on disk and reports the last day with data", async () => {
		const dir = await mkdtemp(join(tmpdir(), "months-"));
		const path = join(dir, "2026-07.json");
		await writeFile(
			path,
			JSON.stringify({ days: { "2026-07-01": filled(1), "2026-07-30": filled(30) } }),
		);

		const result = await writeMonthlyFiles(
			new Map<string, MonthlyData>([
				["2026-07", { days: { "2026-07-30": empty(), "2026-07-31": filled(31) } }],
				["2026-08", { days: { "2026-08-01": filled(1), "2026-08-02": empty() } }],
			]),
			2,
			dir,
		);

		const july = JSON.parse(await readFile(path, "utf-8")) as MonthlyData;
		expect(Object.keys(july.days)).toEqual(["2026-07-01", "2026-07-30", "2026-07-31"]);
		expect(july.days["2026-07-30"]).toEqual(filled(30));
		expect(result).toEqual({ count: 2, lastDataDate: "2026-08-01" });
	});

	it("reports no last day when every written month is empty", async () => {
		const dir = await mkdtemp(join(tmpdir(), "months-"));

		const result = await writeMonthlyFiles(
			new Map<string, MonthlyData>([["2026-12", { days: { "2026-12-01": empty() } }]]),
			2,
			dir,
		);

		expect(result).toEqual({ count: 1, lastDataDate: null });
	});
});
