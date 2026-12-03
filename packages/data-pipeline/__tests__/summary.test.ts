import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { finalizeSummaryFile, incrementalSummary } from "../src/summary.js";
import { writeSummary } from "../src/upload.js";

const base = {
	gridPoints: 500,
	previousStart: "1940-01-01",
	previousEnd: "2026-11-20",
	fetchStart: "2026-11-15",
	lastDataDate: "2026-11-27",
};

describe("incrementalSummary", () => {
	it("advances the end date to the last day with data", () => {
		expect(incrementalSummary(base)).toEqual({
			gridPoints: 500,
			startDate: "1940-01-01",
			endDate: "2026-11-27",
			monthCount: 0,
		});
	});

	it("keeps the previous end date when the run found no data", () => {
		expect(incrementalSummary({ ...base, lastDataDate: null }).endDate).toBe("2026-11-20");
	});

	it("never moves the end date backwards", () => {
		expect(incrementalSummary({ ...base, lastDataDate: "2026-11-18" }).endDate).toBe("2026-11-20");
	});

	it("starts from the fetch window on a first run", () => {
		const summary = incrementalSummary({ ...base, previousStart: null, previousEnd: null });
		expect(summary.startDate).toBe("2026-11-15");
		expect(summary.endDate).toBe("2026-11-27");
	});

	it("extends the start date when a backfill reaches before it", () => {
		const summary = incrementalSummary({
			...base,
			previousStart: "2026-01-01",
			fetchStart: "2025-06-01",
		});
		expect(summary.startDate).toBe("2025-06-01");
	});

	it("fails when there is no data at all", () => {
		expect(() => incrementalSummary({ ...base, previousEnd: null, lastDataDate: null })).toThrow();
	});
});

describe("finalizeSummaryFile", () => {
	const run = {
		gridPoints: 500,
		startDate: "2026-11-22",
		endDate: "2026-12-03",
		lastDataDate: "2026-11-28",
		monthCount: 2,
	};

	it("rewrites the summary the pipeline wrote using the previous range", async () => {
		const dir = await mkdtemp(join(tmpdir(), "summary-"));
		await writeSummary(run, dir);
		const path = join(dir, "summary.json");

		await finalizeSummaryFile(path, { PREVIOUS_START: "1940-01-01", PREVIOUS_END: "2026-11-27" });

		expect(JSON.parse(await readFile(path, "utf-8"))).toEqual({
			gridPoints: 500,
			startDate: "1940-01-01",
			endDate: "2026-11-28",
			monthCount: 0,
		});
	});

	it("works from the run alone when there is no previous summary", async () => {
		const dir = await mkdtemp(join(tmpdir(), "summary-"));
		await writeSummary(run, dir);
		const path = join(dir, "summary.json");

		await finalizeSummaryFile(path, { PREVIOUS_START: "", PREVIOUS_END: "" });

		expect(JSON.parse(await readFile(path, "utf-8"))).toMatchObject({
			startDate: "2026-11-22",
			endDate: "2026-11-28",
		});
	});
});
