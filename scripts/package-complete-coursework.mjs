import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const args = process.argv.slice(2);
const localExtras = args.includes('--local-extras');
const extrasIndex = args.indexOf('--extras');
if (extrasIndex >= 0 && (!args[extrasIndex + 1] || args[extrasIndex + 1].startsWith('--'))) throw new Error('--extras requires a JSON file path.');
const extrasPath = extrasIndex < 0 ? resolve(root, 'artifacts/assignment-delivery/local-extras.json') : resolve(args[extrasIndex + 1]);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const record = JSON.parse(await readFile(resolve(root, 'doc/complete-coursework-verification.json'), 'utf8'));
if (git(['status', '--porcelain'])) throw new Error('Commit the source and verification records before creating the delivery.');
const commit = git(['rev-parse', 'HEAD']);
const branch = git(['branch', '--show-current']);
const historyRefs = [
  'HEAD', 'refs/heads/feat/dsh-whale-haven', 'refs/heads/phase2-box-config',
  'refs/tags/final', 'refs/tags/p2', 'refs/tags/p2-complete', 'refs/tags/code-atlas-v0.3.0',
  'refs/tags/whale-haven-v0.1.0-preview', 'refs/tags/whale-haven-v0.2.0', 'refs/tags/whale-haven-v0.3.0',
  `refs/tags/${record.gitTag}`,
];
for (const ref of historyRefs) git(['rev-parse', '--verify', `${ref}^{commit}`]);
if (git(['rev-parse', `${record.gitTag}^{commit}`]) !== commit) throw new Error('The comprehensive delivery tag must point at the source being packaged.');
const forbidden = /(^|\/)(node_modules|\.git|\.DS_Store|\.env(?:\..*)?|pre-upgrade-private|whale-private|\.whale-haven|\.vscode-test)(\/|$)/;
const safeRelative = value => {
  if (isAbsolute(value) || value.split(/[\\/]/).includes('..') || forbidden.test(value)) throw new Error(`Unsafe delivery path: ${value}`);
  return value;
};
const output = resolve(root, `artifacts/software-design-coursework-${record.date}${localExtras ? '-local' : ''}.zip`);
const temporaryOutput = output.replace(/\.zip$/, `.partial-${process.pid}.zip`);
const staging = await mkdtemp(resolve(tmpdir(), 'software-coursework-'));
const base = resolve(staging, 'SoftwareDesignAssignment');
const copied = [];
async function copyFile(from, to, purpose, expectedSha256) {
  safeRelative(to);
  const info = await stat(from);
  if (!info.isFile()) throw new Error(`Only explicitly selected files may be copied: ${from}`);
  if (expectedSha256 && sha256(await readFile(from)) !== expectedSha256) throw new Error(`Selected file changed since verification: ${from}`);
  await mkdir(dirname(resolve(base, to)), { recursive: true });
  await cp(from, resolve(base, to), { errorOnExist: true, force: false });
  const copiedSha256 = sha256(await readFile(resolve(base, to)));
  if (expectedSha256 && copiedSha256 !== expectedSha256) throw new Error(`Copied file differs from verification: ${to}`);
  copied.push({ path: to, bytes: info.size, sha256: copiedSha256, purpose });
}
async function filesIn(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Unexpected symbolic link: ${path}`);
    if (entry.isDirectory()) files.push(...await filesIn(path));
    else if (entry.isFile()) files.push(path);
  }
  return files.sort();
}
try {
  await mkdir(base, { recursive: true });
  const tarPath = resolve(staging, 'source.tar');
  execFileSync('git', ['archive', '--format=tar', '--prefix=source/', '-o', tarPath, commit], { cwd: root });
  execFileSync('tar', ['-xf', tarPath, '-C', base]);
  // Compile the committed source in its final directory structure. A temporary
  // dependency link avoids stale dist files and keeps source-map paths valid.
  const dependencyLink = resolve(base, 'source/node_modules');
  await symlink(resolve(root, 'node_modules'), dependencyLink, 'dir');
  try {
    execFileSync('npm', ['run', 'build', '--silent'], { cwd: resolve(base, 'source'), stdio: 'inherit' });
  } finally {
    await rm(dependencyLink);
  }
  await copyFile(resolve(root, 'doc/complete-coursework-guide.md'), 'README-作业说明.md', 'Complete installation, usage, design and verification guide');
  for (const item of record.packages) {
    if (item.localOnly && !localExtras) continue;
    const file = resolve(root, item.source);
    if (sha256(await readFile(file)) !== item.sha256) throw new Error(`Package differs from its verification record: ${item.source}`);
    await copyFile(file, item.destination, item.purpose, item.sha256);
  }
  await writeFile(resolve(base, 'optional/legacy-dsh-svg/兼容性说明.md'), '# 旧版 SVG 会话工具（选读）\n\n这是此前的课程扩展基础，不是本次要求的两个 DSH 页面插件。仅匹配 DSH 0.2.2-rc.5 / Cordis ~4.1.0 / Node 24.9+。请勿直接安装到本机 Desktop 2.0.16 的 DSH 0.2.0-rc.1 环境；本次代码地图与小屋使用后者。源码和独立验证见 source/extensions/dsh-svg 与 source/doc/dsh.md。\n');
  await mkdir(resolve(base, 'history'), { recursive: true });
  execFileSync('git', ['bundle', 'create', resolve(base, 'history/svg-software-lab1.bundle'), ...historyRefs], { cwd: root });
  execFileSync('git', ['bundle', 'verify', resolve(base, 'history/svg-software-lab1.bundle')], { cwd: root, stdio: 'pipe' });
  if (localExtras) {
    const extras = JSON.parse(await readFile(extrasPath, 'utf8'));
    for (const item of extras.files) {
      if (!/^(materials|evidence|screenshots)\//.test(item.destination)) throw new Error(`Invalid local extras category: ${item.destination}`);
      if (!item.sha256) throw new Error(`Selected extra requires a verification hash: ${item.destination}`);
      await copyFile(item.source, item.destination, item.purpose, item.sha256);
    }
  }
  const paths = await filesIn(base);
  for (const path of paths) safeRelative(relative(base, path));
  const manifest = {
    format: 1, date: record.date, sourceCommit: commit, branch,
    scope: ['plugin-based CLI', 'VSCode SVG badge and Outline', `DSH Code Atlas ${record.packages.find(item => item.source.startsWith('extensions/dsh-code-atlas/'))?.version}`, `DSH Whale Haven ${record.packages.find(item => item.source.startsWith('extensions/dsh-whale-haven/'))?.version}`],
    localOnly: localExtras,
    redistribution: localExtras ? 'Local handoff contains user-supplied course material and character art; do not upload this archive to a public release.' : 'Code and public-placeholder build; third-party notices and project license restrictions apply.',
    verification: 'source/doc/complete-coursework-verification.json',
    historyRefs, copiedFiles: copied,
    exclusions: ['node_modules', 'private DSH profiles, conversations and state backups', 'credentials', 'Git configuration and reflogs', 'downloaded test editor runtimes', 'development caches'],
    deliveryCaveat: 'Published p2 is the historical CLI-only snapshot; this archive and the new coursework tag include all components. The requested p2 tag has not been overwritten.',
  };
  await writeFile(resolve(base, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  const checksums = [];
  for (const path of await filesIn(base)) checksums.push(`${sha256(await readFile(path))}  ${relative(base, path)}`);
  await writeFile(resolve(base, 'SHA256SUMS.txt'), checksums.join('\n') + '\n');
  await mkdir(dirname(output), { recursive: true });
  await rm(temporaryOutput, { force: true });
  // Python's standard ZIP writer sets the UTF-8 filename flag. The macOS zip
  // command can omit it, leaving Chinese names unreadable in other extractors.
  execFileSync('python3', ['-c', `
from pathlib import Path
import sys, zipfile
base, output = Path(sys.argv[1]), Path(sys.argv[2])
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for path in sorted(base.rglob('*')):
        if path.is_file():
            archive.write(path, path.relative_to(base.parent))
with zipfile.ZipFile(output) as archive:
    invalid = archive.testzip()
    if invalid:
        raise RuntimeError('Invalid archive member: ' + invalid)
`, base, temporaryOutput]);
  await rename(temporaryOutput, output);
  const result = { archive: output, sourceCommit: commit, localOnly: localExtras, bytes: (await stat(output)).size, files: checksums.length + 1, sha256: sha256(await readFile(output)), zipIntegrityPassed: true };
  await writeFile(output.replace(/\.zip$/, '.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally {
  await rm(temporaryOutput, { force: true });
  await rm(staging, { recursive: true, force: true });
}
