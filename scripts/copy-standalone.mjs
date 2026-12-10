import { cpSync, existsSync, lstatSync, mkdirSync, realpathSync, rmSync } from "node:fs";

const standalone = ".next/standalone";
const staticSource = ".next/static";
const standaloneNext = `${standalone}/.next`;
const staticDestination = `${standaloneNext}/static`;
mkdirSync(standalone, { recursive: true });
if (existsSync(standaloneNext) && lstatSync(standaloneNext).isSymbolicLink()) {
  rmSync(standaloneNext);
  mkdirSync(standaloneNext, { recursive: true });
  cpSync(".next/server", `${standaloneNext}/server`, { recursive: true });
  cpSync(".next/static", `${standaloneNext}/static`, { recursive: true });
  for (const file of ["required-server-files.json", "build-manifest.json"]) {
    if (existsSync(`.next/${file}`)) cpSync(`.next/${file}`, `${standaloneNext}/${file}`);
  }
}
mkdirSync(standaloneNext, { recursive: true });
if (!existsSync(staticDestination) || realpathSync(staticSource) !== realpathSync(staticDestination)) {
  cpSync(staticSource, staticDestination, { recursive: true });
}
cpSync("public", `${standalone}/public`, { recursive: true });
console.log("Standalone assets copied.");
