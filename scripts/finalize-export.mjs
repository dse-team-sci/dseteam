import { stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");

await stat(path.join(out, "index.html"));
await writeFile(path.join(out, ".nojekyll"), "");
console.log("静态导出完成。");
