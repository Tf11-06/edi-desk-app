// Writes the made-up sample documents to public/samples/. Run with `pnpm samples`.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sampleFiles } from "../src/samples/sample-documents";

const dir = path.join(process.cwd(), "public", "samples");
mkdirSync(dir, { recursive: true });
for (const { name, bytes } of sampleFiles()) {
  writeFileSync(path.join(dir, name), bytes);
  console.log(`public/samples/${name}`);
}
