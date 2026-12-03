import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { lastDateWithData, mergeMonth } from "./merge.js";
import type { GridPoint, MonthlyData } from "./transform.js";

const OUTPUT_DIR = join(process.cwd(), "output");
const MONTHS_DIR = join(OUTPUT_DIR, "months");

export async function ensureOutputDirs(): Promise<void> {
	await mkdir(MONTHS_DIR, { recursive: true });
}

async function readMonth(path: string): Promise<MonthlyData | null> {
	try {
		return JSON.parse(await readFile(path, "utf-8")) as MonthlyData;
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
		throw err;
	}
}

export async function writeMonthlyFiles(
	monthlyData: Map<string, MonthlyData>,
	gridSize: number,
	monthsDir: string = MONTHS_DIR,
): Promise<{ count: number; lastDataDate: string | null }> {
	let count = 0;
	let lastDataDate: string | null = null;
	for (const [monthKey, data] of monthlyData) {
		const path = join(monthsDir, `${monthKey}.json`);
		const merged = mergeMonth(await readMonth(path), data, gridSize);
		await writeFile(path, JSON.stringify(merged));
		const last = lastDateWithData(merged);
		if (last && (!lastDataDate || last > lastDataDate)) lastDataDate = last;
		count++;
	}
	return { count, lastDataDate };
}

export async function writeGrid(grid: GridPoint[]): Promise<void> {
	await writeFile(join(OUTPUT_DIR, "grid.json"), JSON.stringify(grid));
	console.log(`Wrote grid.json (${grid.length} points)`);
}

export async function writeSummary(
	options: {
		gridPoints: number;
		startDate: string;
		endDate: string;
		lastDataDate: string | null;
		monthCount: number;
	},
	outputDir: string = OUTPUT_DIR,
): Promise<void> {
	const summary = {
		gridPoints: options.gridPoints,
		startDate: options.startDate,
		endDate: options.endDate,
		lastDataDate: options.lastDataDate,
		monthCount: options.monthCount,
		generatedAt: new Date().toISOString(),
	};
	await writeFile(join(outputDir, "summary.json"), JSON.stringify(summary, null, 2));
}

export async function logOutputStats(): Promise<void> {
	const files = await readdir(MONTHS_DIR);
	let totalBytes = 0;
	for (const f of files) {
		const s = await stat(join(MONTHS_DIR, f));
		totalBytes += s.size;
	}
	const gridStat = await stat(join(OUTPUT_DIR, "grid.json"));
	const summaryStat = await stat(join(OUTPUT_DIR, "summary.json"));
	totalBytes += gridStat.size + summaryStat.size;

	console.log(
		`${files.length} monthly files + grid.json + summary.json (${(totalBytes / 1024 / 1024).toFixed(1)} MB total)`,
	);
}
