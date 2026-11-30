import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
if (git(['status', '--porcelain'])) throw new Error('Commit source and acceptance records before packaging.');
const version = JSON.parse(await readFile(resolve(root, 'extensions/dsh-whale-haven/package.json'), 'utf8')).version;
const preview = process.argv.includes('--preview');
let evidence, evidenceFile;
for(const file of ['whale-haven-3d-verification.json','whale-haven-verification.json']){
 const record=await readFile(resolve(root,'doc',file),'utf8').then(JSON.parse,error=>{if(error.code==='ENOENT')return undefined;throw error;});
 if(record?.version===version){evidence=record;evidenceFile=file;break;}
}
if(!evidence)throw new Error('No verification record matches this plugin version.');
if (evidence.version !== version) throw new Error('Verification records refer to a different plugin version.');
if (!evidence.desktopAcceptance && !preview) throw new Error('Real Desktop acceptance must be recorded before delivery.');
const packagePath = resolve(root, `extensions/dsh-whale-haven/artifacts/dsh-whale-haven-${version}.tgz`);
const buildInfo = JSON.parse(execFileSync('tar', ['-xOf', packagePath, 'package/lib/build-info.json'], {encoding:'utf8'}));
if (buildInfo.localCharacterAssets || buildInfo.redistribution !== 'source-and-code-only') throw new Error('Public delivery cannot contain local character art. Rebuild without WHALE_LOCAL_ASSETS.');
const digest = createHash('sha256').update(await readFile(packagePath)).digest('hex');
if (digest !== evidence.packageSha256) throw new Error('Rebuilt package differs from the accepted archive. Repeat installed-package verification.');
const commit = git(['rev-parse', 'HEAD']);
if(evidence.implementationCommit){
 const changed=git(['diff','--name-only',evidence.implementationCommit,commit,'--','extensions/dsh-whale-haven/src','extensions/dsh-whale-haven/package.json','extensions/dsh-whale-haven/package-lock.json','extensions/dsh-whale-haven/scripts/build.mjs','extensions/dsh-whale-haven/README.md','extensions/dsh-whale-haven/cordis.patch.yml','extensions/dsh-whale-haven/THIRD_PARTY_NOTICES.md']);
 if(changed)throw new Error('Source differs from the accepted implementation; rebuild and reverify the archive.');
}
const output = resolve(root, `artifacts/whale-haven-v${version}${preview ? '-preview' : ''}.zip`);
await mkdir(dirname(output), { recursive: true });
const staging = await mkdtemp(resolve(tmpdir(), 'whale-haven-delivery-'));
try {
  await writeFile(output, execFileSync('git', ['archive', '--format=zip', '--prefix=WhaleHaven/source/', commit], { cwd: root, maxBuffer: 64 * 1024 * 1024 }));
  const delivery = resolve(staging, 'WhaleHaven');
  await mkdir(resolve(delivery, 'packages'), { recursive: true });
  await cp(packagePath, resolve(delivery, `packages/dsh-whale-haven-${version}.tgz`));
  await writeFile(resolve(delivery, 'manifest.json'), JSON.stringify({ version, desktopAcceptance: evidence.desktopAcceptance, preview, branch: 'feat/dsh-whale-haven',
    sourceCommit: commit, implementationCommit: evidence.implementationCommit??commit, verificationRecord: `source/doc/${evidenceFile}`, packageSha256: digest, desktop: '2.0.16', dsh: '0.2.0-rc.1', cordis: '4.0.4' }, null, 2) + '\n');
  await writeFile(resolve(delivery, 'START-HERE.md'), `# Whale Haven 交付包\n\n源码版本：${commit}\n\n${preview ? "预览交付：桌面交互验收尚未完成，详见验收记录。模型功能只以无网络替身验证。" : "本版文档列明的桌面操作验收已完成。模型在线范围以验收记录为准。"}\n\n安装包在 packages/，源码、示例、公开预览截图和本版验收记录在 source/。本包不含未许可角色图片；本机角色包和含角色的实机截图单独留在本机交付中。\n\n在本目录运行：\n\n\`\`\`sh\nnode source/extensions/dsh-whale-haven/scripts/local-desktop.mjs install packages/dsh-whale-haven-${version}.tgz\nnode source/extensions/dsh-whale-haven/scripts/local-desktop.mjs launch\n\`\`\`\n\n目标版本为 DSH Desktop 2.0.16；安装到独立 whale-haven 测试环境。用法与卸载步骤见 source/extensions/dsh-whale-haven/README.md，实际验收见 source/doc/${evidenceFile.replace(/\.json$/,'.md')}。\n`);
  execFileSync('zip', ['-qr', output, 'WhaleHaven'], { cwd: staging });
  console.log(`Created ${output} from committed source ${commit}.`);
} finally { await rm(staging, { recursive: true, force: true }); }
