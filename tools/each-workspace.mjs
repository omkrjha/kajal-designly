/** Runs one npm script in every part of the project that has it.  */
import { spawnSync } from "node:child_process";

const result = spawnSync(`npm run ${process.argv[2]} --workspaces --if-present`, { stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
