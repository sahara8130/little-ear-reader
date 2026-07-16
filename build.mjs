import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";

await build({
  entryPoints: ["src/transcribe-worker.js"],
  bundle: true,
  platform: "browser",
  format: "iife",
  target: ["chrome100", "safari16"],
  outfile: "public/transcribe-worker.js",
  minify: true,
});

const wasmSource = path.resolve("node_modules/onnxruntime-web/dist");
const wasmTarget = path.resolve("public/wasm");
fs.mkdirSync(wasmTarget, { recursive: true });
for (const name of fs.readdirSync(wasmSource)) {
  if (name.endsWith(".wasm") || name.endsWith(".mjs")) {
    fs.copyFileSync(path.join(wasmSource, name), path.join(wasmTarget, name));
  }
}
