import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";

const packageJson = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);
const workspacePackages = new Set(["@ridee/shared"]);

// Every npm dependency is left external so native/Node packages are resolved at
// runtime. Workspace packages are bundled instead: their source uses extension-
// less TypeScript imports that plain Node cannot execute.
const external = Object.keys(packageJson.dependencies ?? {}).filter(
  (name) => !workspacePackages.has(name),
);

await esbuild.build({
  entryPoints: [fileURLToPath(new URL("../src/index.ts", import.meta.url))],
  outfile: fileURLToPath(new URL("../dist/index.js", import.meta.url)),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  external,
  logLevel: "info",
});
