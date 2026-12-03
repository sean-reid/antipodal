import type { DayEntry, MonthlyData } from "./transform.js";

export function hasData(entries: DayEntry[]): boolean {
	return entries.some((e) => e.t1 !== null || e.p1 !== null);
}

export function mergeMonth(
	existing: MonthlyData | null,
	incoming: MonthlyData,
	gridSize: number,
): MonthlyData {
	const days: Record<string, DayEntry[]> = {};

	for (const [date, entries] of Object.entries(existing?.days ?? {})) {
		if (entries.length === gridSize) days[date] = entries;
	}

	for (const [date, entries] of Object.entries(incoming.days)) {
		if (hasData(entries) || !(date in days)) days[date] = entries;
	}

	return { days: Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b))) };
}

export function lastDateWithData(month: MonthlyData): string | null {
	const dates = Object.keys(month.days).sort().reverse();
	return dates.find((date) => hasData(month.days[date])) ?? null;
}
