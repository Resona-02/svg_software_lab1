import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const args = process.argv.slice(2);
if (args.some(arg => !['--preview', '--local'].includes(arg))) throw new Error('Usage: node scripts/package-whale-haven.mjs [--preview] [--local]');
const preview = args.includes('--preview');
const local = args.includes('--local');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const forbidden = /(^|\/)(node_modules|\.git|\.DS_Store|\.env(?:\.[^/]*)?|pre-upgrade-private|whale-private|\.whale-haven|\.vscode-test)(\/|$)/;
const safeRelative = value => {
  if (typeof value !== 'string' || !value || isAbsolute(value) || value.includes('\\') || value.split('/').some(part => !part || part === '.' || part === '..') || forbidden.test(value)) {
    throw new Error(`Unsafe delivery path: ${value}`);
  }
  return value;
};
const requireDigest = value => {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) throw new Error('Selected evidence requires a SHA-256 digest.');
  return value;
};
async function selectedFile(file, expectedSha256) {
  safeRelative(file);
  requireDigest(expectedSha256);
  // A selected file must not escape through a symlink in any parent directory.
  let current = root;
  for (const part of file.split('/')) {
    current = resolve(current, part);
    if ((await lstat(current)).isSymbolicLink()) throw new Error(`Selected file uses a symbolic link: ${file}`);
  }
  if (!(await lstat(current)).isFile()) throw new Error(`Selected evidence is not a file: ${file}`);
  const bytes = await readFile(current);
  if (sha256(bytes) !== expectedSha256) throw new Error(`File differs from accepted evidence: ${file}`);
  return { source: file, absolute: current, bytes: bytes.length, sha256: expectedSha256 };
}
if (git(['status', '--porcelain'])) throw new Error('Commit source and acceptance records before packaging.');
const version = JSON.parse(await readFile(resolve(root, 'extensions/dsh-whale-haven/package.json'), 'utf8')).version;
if (!/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(version)) throw new Error('Invalid plugin version.');
let evidence, evidenceFile;
for (const file of ['whale-haven-atmosphere-verification.json', 'whale-haven-motion-verification.json', 'whale-haven-reading-verification.json', 'whale-haven-autonomy-verification.json', 'whale-haven-life-verification.json', 'whale-haven-3d-verification.json', 'whale-haven-verification.json']) {
  const record = await readFile(resolve(root, 'doc', file), 'utf8').then(JSON.parse, error => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
  if (record?.version === version) { evidence = record; evidenceFile = file; break; }
}
if (!evidence) throw new Error('No verification record matches this plugin version.');
if (!evidence.desktopAcceptance && !preview) throw new Error('Real Desktop acceptance must be recorded before delivery.');
const commit = git(['rev-parse', 'HEAD']);
const branch = git(['branch', '--show-current']);
if (!branch) throw new Error('Package from the accepted branch, not a detached HEAD.');
if (evidence.implementationCommit) {
  const changed = git(['diff', '--name-only', evidence.implementationCommit, commit, '--',
    'extensions/dsh-whale-haven/src', 'extensions/dsh-whale-haven/package.json',
    'extensions/dsh-whale-haven/package-lock.json', 'extensions/dsh-whale-haven/scripts',
    'extensions/dsh-whale-haven/assets/characters', 'extensions/dsh-whale-haven/README.md',
    'extensions/dsh-whale-haven/cordis.patch.yml', 'extensions/dsh-whale-haven/THIRD_PARTY_NOTICES.md']);
  if (changed) throw new Error('Source differs from the accepted implementation; rebuild and reverify the archive.');
}
const releaseTag = `whale-haven-v${version}${preview ? '-preview' : ''}`;
const historyRefs = [`refs/heads/${branch}`];
let releaseTagCommit;
try { releaseTagCommit = git(['rev-parse', '--verify', `refs/tags/${releaseTag}^{commit}`]); }
catch (error) { if (!preview) throw new Error(`Create the accepted ${releaseTag} tag before packaging.`, { cause: error }); }
if (releaseTagCommit) historyRefs.push(`refs/tags/${releaseTag}`);

async function acceptedPackage(isLocal) {
  const expectedPath = `extensions/dsh-whale-haven/artifacts/dsh-whale-haven-${version}${isLocal ? '-local' : ''}.tgz`;
  const record = isLocal ? evidence.localPackage : evidence.publicPackage;
  if (isLocal && !record) throw new Error('--local requires an accepted localPackage record.');
  const file = record?.file ?? expectedPath;
  if (file !== expectedPath) throw new Error(`Unexpected package path for version ${version}: ${file}`);
  const digest = record?.sha256 ?? (!isLocal ? evidence.packageSha256 : undefined);
  if (!isLocal && evidence.packageSha256 && evidence.packageSha256 !== digest) throw new Error('Public package digests in the evidence disagree.');
  const selected = await selectedFile(file, digest);
  if (record?.bytes !== undefined && record.bytes !== selected.bytes) throw new Error(`Package size differs from evidence: ${file}`);
  const buildInfo = JSON.parse(execFileSync('tar', ['-xOf', selected.absolute, 'package/lib/build-info.json'], { encoding: 'utf8' }));
  const redistribution = isLocal ? 'local-user-preview-only' : 'source-and-code-only';
  if (buildInfo.version !== version || buildInfo.localCharacterAssets !== isLocal || buildInfo.redistribution !== redistribution) {
    throw new Error(`Package build metadata differs from the requested asset mode/version: ${file}`);
  }
  // Inspect without extracting: no profiles, credentials or symlinks belong in a tgz.
  const entries = JSON.parse(execFileSync('python3', ['-c', `
import json, sys, tarfile
with tarfile.open(sys.argv[1], 'r:gz') as archive:
    print(json.dumps([{'name': item.name.rstrip('/'), 'link': item.issym() or item.islnk()} for item in archive.getmembers()]))
`, selected.absolute], { encoding: 'utf8' }));
  for (const entry of entries) {
    safeRelative(entry.name);
    if ((entry.name !== 'package' && !entry.name.startsWith('package/')) || entry.link) throw new Error(`Unexpected package member: ${entry.name}`);
  }
  if (!isLocal) for (const action of ['still', 'idle', 'run', 'actions']) {
    const chunk = execFileSync('tar', ['-xOf', selected.absolute, `package/lib/client.character-${action}.js`], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    if (chunk.includes('data:image/')) throw new Error('Public delivery cannot contain local character art. Rebuild without WHALE_LOCAL_ASSETS.');
  }
  return { ...selected, buildInfo };
}
const publicPackage = await acceptedPackage(false);
const localPackage = local ? await acceptedPackage(true) : undefined;
const screenshots = [];
const characterSources = [];
if (local) {
  for (const item of evidence.screenshots ?? []) {
    if (!/^artifacts\/whale-(?:life|autonomy|reading|motion|0\.7)-local\/screenshots\/[^/]+\.(?:png|jpe?g|webp)$/.test(item.file)) throw new Error(`Screenshot is outside the accepted local screenshot directory: ${item.file}`);
    screenshots.push(await selectedFile(item.file, item.sha256));
  }
  const assetRoot = 'extensions/dsh-whale-haven/assets/characters/dafeiyu/';
  const allowedAssets = new Set(['idle.png', 'idle.webp', 'run.webp', 'actions-v1.webp'].map(file => assetRoot + file));
  const assetHashes = JSON.parse(await readFile(resolve(root, 'extensions/dsh-whale-haven/assets/characters/source-hashes.json'), 'utf8')).files;
  const acceptedSources = evidence.localCharacterSources;
  if (!Array.isArray(acceptedSources) || acceptedSources.length !== allowedAssets.size) throw new Error(`Local delivery requires exactly ${allowedAssets.size} accepted character source files.`);
  const seenAssets = new Set();
  for (const item of acceptedSources) {
    if (!allowedAssets.has(item.file)) throw new Error(`Character source is outside the explicit asset whitelist: ${item.file}`);
    if (seenAssets.has(item.file)) throw new Error(`Duplicate character source: ${item.file}`);
    seenAssets.add(item.file);
    const pluginRelative = item.file.replace(/^extensions\/dsh-whale-haven\//, '');
    if (assetHashes[pluginRelative] !== item.sha256) throw new Error(`Character source hash differs from the recorded material provenance: ${item.file}`);
    const action = { 'idle.png': 'still', 'idle.webp': 'idle', 'run.webp': 'run', 'actions-v1.webp': 'actions' }[basename(item.file)];
    if (localPackage.buildInfo.characterHashes?.[action] !== item.sha256) throw new Error(`Character source differs from the accepted local build: ${item.file}`);
    characterSources.push(await selectedFile(item.file, item.sha256));
  }
}
const output = resolve(root, `artifacts/whale-haven-v${version}${preview ? '-preview' : ''}${local ? '-local' : ''}.zip`);
const temporaryOutput = output.replace(/\.zip$/, `.partial-${process.pid}.zip`);
await mkdir(dirname(output), { recursive: true });
const staging = await mkdtemp(resolve(tmpdir(), 'whale-haven-delivery-'));
const delivery = resolve(staging, 'WhaleHaven');
const copied = [];
async function copyAccepted(item, destination, purpose) {
  safeRelative(destination);
  await mkdir(dirname(resolve(delivery, destination)), { recursive: true });
  await cp(item.absolute, resolve(delivery, destination), { errorOnExist: true, force: false });
  if (sha256(await readFile(resolve(delivery, destination))) !== item.sha256) throw new Error(`Copied file changed: ${destination}`);
  const entry = { source: item.source, file: destination, bytes: item.bytes, sha256: item.sha256, purpose };
  copied.push(entry);
  return entry;
}
async function filesIn(directory) {
  const files = [];
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, item.name);
    safeRelative(relative(delivery, path));
    if (item.isSymbolicLink()) throw new Error(`Unexpected delivery symlink: ${path}`);
    if (item.isDirectory()) files.push(...await filesIn(path));
    else if (item.isFile()) files.push(path);
    else throw new Error(`Unexpected delivery file type: ${path}`);
  }
  return files.sort();
}
try {
  const sourceZip = resolve(staging, 'committed-source.zip');
  execFileSync('git', ['archive', '--format=zip', '--prefix=WhaleHaven/source/', '-o', sourceZip, commit], { cwd: root });
  execFileSync('python3', ['-c', `
from pathlib import PurePosixPath
import os, stat, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as archive:
    for entry in archive.infolist():
        path = PurePosixPath(entry.filename)
        if path.is_absolute() or '..' in path.parts or not entry.filename.startswith('WhaleHaven/source/') or stat.S_ISLNK(entry.external_attr >> 16):
            raise RuntimeError('Unsafe committed source member: ' + entry.filename)
    archive.extractall(sys.argv[2])
    for entry in archive.infolist():
        mode = entry.external_attr >> 16
        if mode:
            os.chmod(os.path.join(sys.argv[2], entry.filename), stat.S_IMODE(mode))
`, sourceZip, staging]);
  await filesIn(delivery);
  if (!local) for (const name of ['idle.png', 'idle.webp', 'run.webp', 'actions-v1.webp']) {
    const file = resolve(delivery, 'source/extensions/dsh-whale-haven/assets/characters/dafeiyu', name);
    const exists = await lstat(file).then(() => true, error => { if (error.code === 'ENOENT') return false; throw error; });
    if (exists) throw new Error('Public source archive unexpectedly contains local character images.');
  }
  const publicEntry = await copyAccepted(publicPackage, `packages/${basename(publicPackage.source)}`, 'Accepted public-placeholder package');
  const localEntry = localPackage ? await copyAccepted(localPackage, `packages/${basename(localPackage.source)}`, 'Accepted local-character package; do not publish') : undefined;
  for (const item of screenshots) await copyAccepted(item, `screenshots/${basename(item.source)}`, evidence.desktopAcceptance ? 'Accepted native screenshot; local-only character art' : 'Isolated automated browser preview; not native DSH acceptance');
  for (const item of characterSources) await copyAccepted(item, `source/${item.source}`, 'Whitelisted character source for rebuilding the local package');
  await mkdir(resolve(delivery, 'history'), { recursive: true });
  execFileSync('git', ['bundle', 'create', resolve(delivery, 'history/whale-haven.bundle'), ...historyRefs], { cwd: root });
  execFileSync('git', ['bundle', 'verify', resolve(delivery, 'history/whale-haven.bundle')], { cwd: root, stdio: 'pipe' });
  await writeFile(resolve(delivery, 'manifest.json'), JSON.stringify({
    format: 2, version, desktopAcceptance: evidence.desktopAcceptance, preview, localOnly: local, branch,
    sourceCommit: commit, implementationCommit: evidence.implementationCommit ?? commit,
    verificationRecord: `source/doc/${evidenceFile}`, packageSha256: publicPackage.sha256,
    publicPackage: publicEntry, ...(localEntry ? { localPackage: localEntry } : {}),
    packages: [publicEntry, ...(localEntry ? [localEntry] : [])],
    screenshots: copied.filter(item => item.file.startsWith('screenshots/')),
    localCharacterSources: copied.filter(item => item.purpose.startsWith('Whitelisted')),
    history: { file: 'history/whale-haven.bundle', refs: historyRefs, releaseTag: releaseTagCommit ? releaseTag : null, releaseTagCommit: releaseTagCommit ?? null },
    host: evidence.host ?? { desktop: '2.0.16', dsh: '0.2.0-rc.1', cordis: '4.0.4' },
    desktop: evidence.host?.desktop ?? '2.0.16', dsh: evidence.host?.dsh ?? '0.2.0-rc.1', cordis: evidence.host?.cordis ?? '4.0.4',
    redistribution: local ? 'Local user handoff contains character art without a confirmed public distribution licence; do not upload this ZIP to a public release.' : 'Source and public-placeholder build only; third-party and project licence restrictions apply.',
    exclusions: ['node_modules', 'private DSH profiles, messages and backups', '.env and credentials', 'Git configuration and reflogs', 'unregistered local files'],
  }, null, 2) + '\n');
  const installPackage = basename((localPackage ?? publicPackage).source);
  await writeFile(resolve(delivery, 'START-HERE.md'), `# Whale Haven ${version} 交付包\n\n源码版本：${commit}\n\n${preview ? '预览交付：桌面交互验收尚未完成，详见验收记录。' : '本版文档列明的桌面操作验收已完成。'}模型与联网功能的实际覆盖范围以验收记录为准。\n\n源码、示例、本版文档及验收记录在 source/；准确安装包、素材模式和文件哈希在 manifest.json 与 SHA256SUMS.txt。${local ? '本机交付另含已登记的角色安装包、截图及可选角色源图片，不含真实私人存档。角色素材尚无明确公开分发许可，本 ZIP 请勿公开上传。' : '本包不含本机角色图片或含角色的原生截图，角色使用公开占位。'}\n\n在本目录运行：\n\n\`\`\`sh\nnode source/extensions/dsh-whale-haven/scripts/local-desktop.mjs install packages/${installPackage}\nnode source/extensions/dsh-whale-haven/scripts/local-desktop.mjs launch\n\`\`\`\n\n目标为 Desktop 2.0.16 / DSH 0.2.0-rc.1 / Cordis 4.0.4；使用独立 whale-haven 环境。操作、构建及卸载见 source/extensions/dsh-whale-haven/README.md，实际验收见 source/doc/${evidenceFile.replace(/\.json$/, '.md')}。源码重建先在 source/ 安装锁文件依赖；只有本机包附带并登记的源素材才能重建同样的角色效果。\n\n版本历史可用 \`git clone history/whale-haven.bundle restored-repo\` 恢复，检出 manifest.json 的 sourceCommit。恢复历史不会包含未跟踪的本机角色图片，需从本机交付 source/ 的相同位置复制。\n`);
  const checksums = [];
  for (const file of await filesIn(delivery)) checksums.push(`${sha256(await readFile(file))}  ${relative(delivery, file)}`);
  await writeFile(resolve(delivery, 'SHA256SUMS.txt'), checksums.join('\n') + '\n');
  // One UTF-8 pass avoids inconsistent metadata from appending to git's ZIP.
  execFileSync('python3', ['-c', `
from pathlib import Path
import sys, zipfile
base, output = Path(sys.argv[1]), Path(sys.argv[2])
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for path in sorted(base.rglob('*')):
        if path.is_file():
            archive.write(path, path.relative_to(base.parent))
with zipfile.ZipFile(output) as archive:
    bad = archive.testzip()
    if bad:
        raise RuntimeError('Invalid archive member: ' + bad)
`, delivery, temporaryOutput]);
  await rename(temporaryOutput, output);
  const result = { archive: output, version, sourceCommit: commit, localOnly: local, files: checksums.length + 1, sha256: sha256(await readFile(output)), zipIntegrityPassed: true };
  await writeFile(output.replace(/\.zip$/, '.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally {
  await rm(temporaryOutput, { force: true });
  await rm(staging, { recursive: true, force: true });
}
