// Cross-platform launcher for build.sh in the pinned Emscripten image (npm run build:surge).
import { spawnSync } from "node:child_process";

const image = "emscripten/emsdk:7.0.1";
const r = spawnSync("docker", ["run", "--rm", "-v", `${process.cwd()}:/src`, image, "bash", "/src/wasm/surge/build.sh"], {
  stdio: "inherit",
  env: { ...process.env, MSYS_NO_PATHCONV: "1" }, // stop Git Bash on Windows from rewriting /src
});
process.exit(r.status ?? 1);
