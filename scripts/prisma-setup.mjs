import {spawnSync} from "node:child_process";
const env={...process.env,DATABASE_URL:process.env.DATABASE_URL||"file:dev.sqlite"};
for(const args of [["generate"],["migrate","deploy"]]){
  const result=spawnSync(process.execPath,["node_modules/prisma/build/index.js",...args],{stdio:"inherit",env});
  if(result.error)throw result.error;
  if(result.status!==0)process.exit(result.status||1);
}
