import { join } from "node:path";
import { finalizeSummaryFile } from "./summary.js";

finalizeSummaryFile(join(process.cwd(), "output", "summary.json"), process.env)
	.then((summary) => console.log(summary))
	.catch((err) => {
		console.error(err);
		process.exit(1);
	});
