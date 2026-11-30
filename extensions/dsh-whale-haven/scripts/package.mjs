import { execFileSync } from 'node:child_process';
import { readFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root,stdio:'inherit',env:process.env});
const manifest=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
execFileSync('npm',['pack','--pack-destination','artifacts'],{cwd:root,stdio:'inherit',env:process.env});
if(process.env.WHALE_LOCAL_ASSETS==='1'){
 const file=`dsh-whale-haven-${manifest.version}`;await rename(resolve(root,`artifacts/${file}.tgz`),resolve(root,`artifacts/${file}-local.tgz`));console.log('LOCAL USER PREVIEW package; do not upload art without a redistribution license.');
}
