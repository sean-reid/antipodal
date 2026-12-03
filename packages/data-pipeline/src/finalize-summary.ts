import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { incrementalSummary } from "./summary.js";

const SUMMARY_PATH = join(process.cwd(), "output", "summary.json");

async function main() {
	const run = JSON.parse(await readFile(SUMMARY_PATH, "utf-8"));
	const summary = incrementalSummary({
		gridPoints: run.gridPoints,
		previousStart: process.env.PREVIOUS_START || null,
		previousEnd: process.env.PREVIOUS_END || null,
		fetchStart: run.startDate,
		lastDataDate: run.lastDataDate,
	});
	await writeFile(SUMMARY_PATH, JSON.stringify(summary));
	console.log(summary);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
