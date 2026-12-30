import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const runNodeScript = (scriptPath, args) => {
  const result = spawnSync(process.execPath, [resolve(scriptPath), ...args], {
    env: process.env,
    stdio: "inherit",
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};

if (process.env.VERCEL_ENV === "production") {
  console.log("Applying pending production database migrations...");
  runNodeScript("node_modules/prisma/build/index.js", ["migrate", "deploy"]);
}

if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_PROJECT_ID === "prj_rim1WSvdhDbQfQtki84kvQeyalX0" && process.env.VERCEL_GIT_COMMIT_REF === "qa/mother-tip-provider-20261230") {
  runNodeScript("scripts/qa-kitchen-tip-build.mjs", []);
}
process.env.NEXT_PUBLIC_PAUSTIK_BUILD_ID = process.env.VERCEL_DEPLOYMENT_ID || randomUUID();
runNodeScript("node_modules/next/dist/bin/next", ["build"]);
