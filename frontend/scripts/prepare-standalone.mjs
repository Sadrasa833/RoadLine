import { cpSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const standaloneRoot = join(root, ".next", "standalone");

if (!existsSync(standaloneRoot)) {
  throw new Error("Missing .next/standalone. Run the production build first.");
}

const copyDirectory = (source, target) => {
  if (!existsSync(source)) {
    return;
  }
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
};

copyDirectory(
  join(root, ".next", "static"),
  join(standaloneRoot, ".next", "static"),
);
copyDirectory(join(root, "public"), join(standaloneRoot, "public"));

console.log("Standalone server assets prepared.");
