import { execFileSync } from 'node:child_process';
import { readFile, rename, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const local=process.env.WHALE_LOCAL_ASSETS==='1';
execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root,stdio:'inherit',env:process.env});
const manifest=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
const info=JSON.parse(await readFile(resolve(root,'lib/build-info.json'),'utf8'));
if(info.localCharacterAssets!==local)throw new Error('Build asset mode differs from requested package mode.');
if(!local)for(const action of ['still','idle','run','actions']){
 const chunk=await readFile(resolve(root,`lib/client.character-${action}.js`),'utf8');
 if(chunk.includes('data:image/'))throw new Error('Public archive unexpectedly contains local character art.');
}
await mkdir(resolve(root,'artifacts'),{recursive:true});
const staging=await mkdtemp(resolve(root,'artifacts','.pack-'));
try{
 execFileSync('npm',['pack','--pack-destination',staging],{cwd:root,stdio:'inherit',env:process.env});
 const filename=`dsh-whale-haven-${manifest.version}`;
 const destination=resolve(root,`artifacts/${filename}${local?'-local':''}.tgz`);
 await rename(resolve(staging,`${filename}.tgz`),destination);
 console.log(`${local?'LOCAL USER PREVIEW; do not upload unlicensed art':'Public code build; character art excluded'}: ${destination}`);
}finally{await rm(staging,{recursive:true,force:true});}
