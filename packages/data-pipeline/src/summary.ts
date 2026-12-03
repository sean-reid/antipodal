import { readFile, writeFile } from "node:fs/promises";

export interface IncrementalSummaryInput {
	gridPoints: number;
	previousStart: string | null;
	previousEnd: string | null;
	fetchStart: string;
	lastDataDate: string | null;
}

export interface Summary {
	gridPoints: number;
	startDate: string;
	endDate: string;
	monthCount: number;
}

export function incrementalSummary(input: IncrementalSummaryInput): Summary {
	const endDate = [input.previousEnd, input.lastDataDate]
		.filter((d): d is string => !!d)
		.sort()
		.pop();
	if (!endDate) {
		throw new Error("No day with data in the previous summary or in this run");
	}
	const startDate =
		input.previousStart && input.previousStart < input.fetchStart
			? input.previousStart
			: input.fetchStart;
	return { gridPoints: input.gridPoints, startDate, endDate, monthCount: 0 };
}

export async function finalizeSummaryFile(
	path: string,
	env: { PREVIOUS_START?: string; PREVIOUS_END?: string },
): Promise<Summary> {
	const run = JSON.parse(await readFile(path, "utf-8"));
	const summary = incrementalSummary({
		gridPoints: run.gridPoints,
		previousStart: env.PREVIOUS_START || null,
		previousEnd: env.PREVIOUS_END || null,
		fetchStart: run.startDate,
		lastDataDate: run.lastDataDate,
	});
	await writeFile(path, JSON.stringify(summary));
	return summary;
}
