import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { assertReleaseQa } from "./release-qa-guard.mjs";

const runNodeScript = (scriptPath, args) => {
  const result = spawnSync(process.execPath, [resolve(scriptPath), ...args], {
    env: process.env,
    stdio: "inherit",
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
};

const releaseQa = process.env.PAUSTIK_ISOLATED_QA==="1" || (process.env.VERCEL_ENV==="preview" && process.env.VERCEL_GIT_COMMIT_REF==="preview/order-history-20270102");
if (releaseQa) assertReleaseQa();

if (process.env.VERCEL_ENV === "production") {
  console.log("Applying pending production database migrations...");
  runNodeScript("node_modules/prisma/build/index.js", ["migrate", "deploy"]);
}

// On this specific QA branch, fail closed instead of inheriting production credentials.
if (releaseQa) {
  console.log("Applying schema and synthetic fixtures to the isolated release QA database...");
  runNodeScript("node_modules/prisma/build/index.js", ["migrate", "deploy"]);
  runNodeScript("node_modules/tsx/dist/cli.mjs", ["scripts/seed-release-qa.ts"]);
}

process.env.NEXT_PUBLIC_PAUSTIK_BUILD_ID = process.env.VERCEL_DEPLOYMENT_ID || randomUUID();
runNodeScript("node_modules/next/dist/bin/next", ["build"]);
