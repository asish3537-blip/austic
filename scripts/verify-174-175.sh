set -eu
test "$VERCEL_ENV" = preview
exec env -i PATH="$PATH" HOME=/tmp NODE_ENV=test PAUSTIK_LOCAL_POSTGRES=true DATABASE_URL=postgresql://test@127.0.0.1:5559/paustik_test bash <<'SHELL'
set -eu
node node_modules/prisma/build/index.js generate
mkdir -p /tmp/pgt
cd /tmp/pgt
npm install --no-audit --no-fund @embedded-postgres/linux-x64@latest
cd -
node --input-type=module <<'NODE'
import {execFileSync,spawn} from "node:child_process";
import {mkdirSync,chownSync,chmodSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
const requirePG=createRequire("/tmp/pgt/package.json");
const {initdb,postgres}=await import(pathToFileURL(requirePG.resolve("@embedded-postgres/linux-x64")));
const pg=createRequire(import.meta.resolve("@prisma/adapter-pg"))("pg");
const dir="/tmp/pgt/db";
const opt={cwd:"/tmp/pgt",uid:65534,gid:65534,stdio:"inherit"};
mkdirSync(dir);chownSync(dir,65534,65534);
for(const f of [initdb,postgres])chmodSync(f,0o755);
execFileSync(initdb,["-D",dir,"-U","test","-A","trust","--locale=C","-E","UTF8"],opt);
const server=spawn(postgres,["-D",dir,"-h","127.0.0.1","-p","5559","-c","timezone=UTC","-c","log_min_error_statement=panic"],opt);
try{
 for(let i=0;i<50;i++){
  await new Promise(r=>setTimeout(r,150));
  const c=new pg.Client({host:"127.0.0.1",port:5559,user:"test",database:"postgres"});
  try{await c.connect()}catch{continue}
  await c.query("create database paustik_test");await c.end();break;
 }
 process.env.PAUSTIK_RUN_KITCHEN_TIP_DB_TEST="true";
 const run=(args)=>execFileSync(process.execPath,args,{stdio:"inherit"});
 run(["node_modules/prisma/build/index.js","migrate","deploy"]);
 run(["--import","tsx","tests/manual-upi-postgres.integration.mts"]);
 run(["--import","tsx","--import","./tests/register-test-hooks.mjs","--test","tests/kitchen-tip-db.test.ts"]);
 console.log("QA_174_175_INTEGRATION_OK");
}finally{server.kill("SIGINT")}
NODE
SHELL
