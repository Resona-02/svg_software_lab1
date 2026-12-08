#!/usr/bin/env python3
"""Integrate an accepted Whale ZIP and prior coursework without rewriting source.

Example (run only after acceptance and committing/tagging the new source):
  python3 scripts/package-integrated-coursework.py \
    --previous old-complete.zip --whale accepted-whale-local.zip \
    --source-commit FULL_SHA --tag whale-haven-v0.4.0 --whale-version 0.4.0 \
    --date 2026-12-01 --output new-complete.zip

The prior archive supplies only whitelisted materials, other installation packages,
and historical evidence. All current source comes from the accepted Whale ZIP and
is checked against its restored Git tag before building the CLI. No live Git
worktree or input archive is changed; product tests are not rerun or relabelled.
"""

import argparse
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import subprocess
import tarfile
import tempfile
import zipfile


ROOT = "SoftwareDesignAssignment/"
WHALE_ROOT = "WhaleHaven/"
FORBIDDEN = {"node_modules", ".git", ".DS_Store", ".whale-haven", "whale-private", "pre-upgrade-private", ".vscode-test"}
PRIVATE_DIRECTORIES = {"profiles", "credentials", "private-credentials", ".dsh", ".deepseek-harness", ".ssh", ".aws"}
ASSET_ROOT = "extensions/dsh-whale-haven/assets/characters/dafeiyu/"
CHARACTER_ACTIONS = {"idle.png": "still", "idle.webp": "idle", "run.webp": "run", "actions-v1.webp": "actions"}
ASSETS = {ASSET_ROOT + name for name in CHARACTER_ACTIONS}
PRESERVED_PACKAGES = ("packages/vscode/", "packages/dsh-code-atlas/", "optional/legacy-dsh-svg/")


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def safe_path(name):
    require(isinstance(name, str) and name and "\\" not in name, f"Invalid archive path: {name}")
    path = PurePosixPath(name)
    require(not path.is_absolute() and ".." not in path.parts, f"Unsafe archive path: {name}")
    require(not any(part in FORBIDDEN or part == ".env" or part.startswith(".env.") for part in path.parts), f"Forbidden private/dependency path: {name}")
    require(not any(part in PRIVATE_DIRECTORIES for part in path.parts[:-1]), f"Private data directory: {name}")
    return path


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def checked_zip(archive, prefix):
    """Check complete checksum coverage, not just the lines that happen to exist."""
    require(archive.testzip() is None, "ZIP integrity check failed")
    names = archive.namelist()
    require(len(names) == len(set(names)), "ZIP has duplicate member names")
    files = set()
    for item in archive.infolist():
        safe_path(item.filename)
        require(item.filename.startswith(prefix), f"Unexpected archive root: {item.filename}")
        require(not stat.S_ISLNK(item.external_attr >> 16), f"ZIP symlink: {item.filename}")
        if not item.is_dir():
            files.add(item.filename.removeprefix(prefix))
    checksum_name = "SHA256SUMS.txt"
    require(checksum_name in files, "ZIP has no complete checksum inventory")
    listed = set()
    for line in archive.read(prefix + checksum_name).decode("utf-8").splitlines():
        fields = line.split("  ", 1)
        require(len(fields) == 2 and re.fullmatch(r"[0-9a-f]{64}", fields[0]), "Malformed checksum inventory")
        expected, name = fields
        safe_path(name)
        require(name not in listed and name != checksum_name, f"Duplicate/self checksum: {name}")
        require(name in files and digest(archive.read(prefix + name)) == expected, f"Checksum mismatch: {name}")
        listed.add(name)
    require(listed == files - {checksum_name}, "Checksum inventory omits or adds archive files")
    return json.loads(archive.read(prefix + "manifest.json"))


def extract(archive, source, destination):
    item = archive.getinfo(source)
    require(not item.is_dir(), f"Expected a file: {source}")
    destination.parent.mkdir(parents=True, exist_ok=True)
    require(not destination.exists(), f"Integration would overwrite a file: {destination}")
    destination.write_bytes(archive.read(item))
    mode = stat.S_IMODE(item.external_attr >> 16)
    if mode:
        destination.chmod(mode)


def checked_member(archive, prefix, item):
    file = item.get("file", item.get("path"))
    safe_path(file)
    data = archive.read(prefix + file)
    require(digest(data) == item.get("sha256"), f"Manifest hash mismatch: {file}")
    if "bytes" in item:
        require(len(data) == item["bytes"], f"Manifest size mismatch: {file}")
    return file, data


def run(command, cwd, log, timeout=180, input_data=None):
    result = subprocess.run(command, cwd=cwd, input=input_data, capture_output=True, timeout=timeout)
    log.parent.mkdir(parents=True, exist_ok=True)
    log.write_bytes(result.stdout + result.stderr)
    require(result.returncode == 0, f"{command[0]} failed ({result.returncode}); see {log}")
    return result


def git_text(arguments, cwd):
    return subprocess.check_output(["git", *arguments], cwd=cwd, text=True).strip()


def refs_in_bundle(bundle, cwd):
    lines = git_text(["bundle", "list-heads", str(bundle)], cwd).splitlines()
    refs = []
    for line in lines:
        commit, ref = line.split(" ", 1)
        require(re.fullmatch(r"[0-9a-f]{40}", commit), "Malformed bundle object ID")
        if ref == "HEAD":
            continue
        require(re.fullmatch(r"refs/(?:heads|tags)/[A-Za-z0-9_./-]+", ref) and ".." not in ref, f"Unexpected bundle ref: {ref}")
        refs.append(ref)
    require(refs, "Bundle contains no branch or tag refs")
    return refs


def inspect_package(path, record):
    data = path.read_bytes()
    require(digest(data) == record["sha256"] and len(data) == record["bytes"], f"Package differs from current source record: {path.name}")
    if path.suffix == ".tgz":
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
            require(len(archive.getnames()) == len(set(archive.getnames())), f"Duplicate tar members: {path.name}")
            for item in archive.getmembers():
                safe_path(item.name)
                require(item.isfile() or item.isdir(), f"Unexpected tar member type: {item.name}")
                require(item.name == "package" or item.name.startswith("package/"), f"Unexpected tar root: {item.name}")
            package = json.load(archive.extractfile("package/package.json"))
            info = json.load(archive.extractfile("package/lib/build-info.json")) if package["name"] == "dsh-whale-haven" else None
            if info is not None:
                if record.get("localOnly"):
                    require(set(info.get("characterHashes", {})) == set(CHARACTER_ACTIONS.values()), "Local Whale package must register every whitelisted character resource")
                else:
                    require(not info.get("characterHashes"), "Public Whale package must not register local character art")
                    require(not any(PurePosixPath(name).name in CHARACTER_ACTIONS for name in archive.getnames()), "Public Whale package contains a local character source image")
                    for action in CHARACTER_ACTIONS.values():
                        chunk = archive.extractfile(f"package/lib/client.character-{action}.js")
                        require(chunk is not None and b"data:image/" not in chunk.read(), f"Public Whale package contains local character art: {action}")
    else:
        require(path.suffix == ".vsix", f"Unexpected installable package: {path.name}")
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            require(archive.testzip() is None, f"Invalid VSIX: {path.name}")
            require(len(archive.namelist()) == len(set(archive.namelist())), f"Duplicate VSIX members: {path.name}")
            for item in archive.infolist():
                safe_path(item.filename)
                require(not stat.S_ISLNK(item.external_attr >> 16), f"VSIX symlink: {item.filename}")
            package = json.loads(archive.read("extension/package.json"))
            info = None
    require(package["version"] == record["version"], f"Package version differs from source record: {path.name}")
    result = {"file": record["destination"], "name": package["name"], "version": package["version"], "sha256": digest(data), "bytes": len(data)}
    if info is not None:
        require(info["version"] == record["version"] and info["localCharacterAssets"] is bool(record.get("localOnly")), f"Whale build metadata differs: {path.name}")
        require(info["redistribution"] == ("local-user-preview-only" if record.get("localOnly") else "source-and-code-only"), f"Whale distribution mode differs: {path.name}")
        result["buildInfo"] = info
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--previous", type=Path, required=True)
    parser.add_argument("--whale", type=Path, required=True)
    parser.add_argument("--source-commit", required=True)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--whale-version", required=True)
    parser.add_argument("--date", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--npm-cache", type=Path)
    parser.add_argument("--offline", action="store_true", help="Use only cached npm packages for the fresh CLI install")
    parser.add_argument("--allow-preview", action="store_true", help="Explicitly include a preview and preserve its pending native-acceptance status")
    parser.add_argument("--domain-lecture", type=Path, help="Include the supplied domain-model lecture PDF as local coursework material")
    args = parser.parse_args()
    running_script = Path(__file__).resolve().read_bytes()
    require(re.fullmatch(r"[0-9a-f]{40}", args.source_commit), "Pass the full accepted source commit")
    require(re.fullmatch(r"[A-Za-z0-9_./-]+", args.tag) and ".." not in args.tag and not args.tag.startswith("-"), "Invalid tag")
    require(re.fullmatch(r"\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?", args.whale_version), "Invalid Whale version")
    require(re.fullmatch(r"\d{4}-\d{2}-\d{2}", args.date), "Invalid delivery date")
    previous, whale, output = args.previous.resolve(), args.whale.resolve(), args.output.resolve()
    require(previous.is_file() and whale.is_file(), "Both accepted input ZIPs must exist")
    require(output not in (previous, whale) and not output.exists(), "Choose a new output filename; existing inputs/deliveries are never overwritten")
    receipt_path, guide_path = output.with_suffix(".json"), output.with_suffix(".md")
    require(not receipt_path.exists() and not guide_path.exists(), "Output receipt/guide already exists; choose a new output filename")
    inputs = {"previousComplete": {"name": previous.name, "sha256": digest(previous.read_bytes())}, "acceptedWhale": {"name": whale.name, "sha256": digest(whale.read_bytes())}}
    partial = output.with_name(output.stem + f".partial-{os.getpid()}.zip")
    receipt_partial = receipt_path.with_name(receipt_path.name + f".partial-{os.getpid()}")
    guide_partial = guide_path.with_name(guide_path.name + f".partial-{os.getpid()}")
    partials = (partial, receipt_partial, guide_partial)
    require(not any(path.exists() or path.is_symlink() for path in partials), "Temporary output already exists; refusing to overwrite it")
    try:
        with tempfile.TemporaryDirectory(prefix="coursework-integrated-") as directory:
            stage = Path(directory)
            base = stage / ROOT.rstrip("/")
            base.mkdir()
            evidence = base / "evidence/current/integrated-delivery"
            historical = base / "evidence/history/previous-complete"
            with zipfile.ZipFile(previous) as old, zipfile.ZipFile(whale) as accepted:
                old_manifest = checked_zip(old, ROOT)
                whale_manifest = checked_zip(accepted, WHALE_ROOT)
                require(whale_manifest.get("sourceCommit") == args.source_commit and whale_manifest.get("version") == args.whale_version, "Accepted Whale ZIP differs from the requested commit/version")
                native_accepted = whale_manifest.get("desktopAcceptance") is True and whale_manifest.get("preview") is False
                require(native_accepted or (args.allow_preview and whale_manifest.get("desktopAcceptance") is False and whale_manifest.get("preview") is True), "Native acceptance is required by default; preview delivery needs explicit --allow-preview")
                require(whale_manifest.get("localOnly") is True, "The full local coursework requires the accepted local-character ZIP")
                require(not whale_manifest.get("packagingOverrides"), "Accepted source must not contain uncommitted packaging overrides")
                current_assets = {}
                character_sources = whale_manifest.get("localCharacterSources", [])
                require(isinstance(character_sources, list) and len(character_sources) == len(ASSETS), f"Accepted local ZIP must register exactly {len(ASSETS)} whitelisted character source files")
                for item in character_sources:
                    file, data = checked_member(accepted, WHALE_ROOT, item)
                    require(file.startswith("source/") and file.removeprefix("source/") in ASSETS, f"Unapproved source addition: {file}")
                    asset = file.removeprefix("source/")
                    require(asset not in current_assets, f"Duplicate character source: {file}")
                    current_assets[asset] = digest(data)
                require(set(current_assets) == ASSETS, "Accepted local ZIP character sources differ from the complete asset whitelist")
                for item in accepted.infolist():
                    if not item.is_dir() and item.filename.startswith(WHALE_ROOT + "source/"):
                        extract(accepted, item.filename, base / item.filename.removeprefix(WHALE_ROOT))
                source_asset_hashes = json.loads((base / "source/extensions/dsh-whale-haven/assets/characters/source-hashes.json").read_text(encoding="utf-8"))["files"]
                for name, expected in current_assets.items():
                    plugin_relative = name.removeprefix("extensions/dsh-whale-haven/")
                    require(source_asset_hashes.get(plugin_relative) == expected, f"Character source differs from committed material provenance: {name}")
                # Carry back explicitly selected categories. Old source, active Whale
                # packages and current labels never overwrite the accepted source.
                preserved_materials = 0
                for item in old.infolist():
                    if item.is_dir():
                        continue
                    rel = item.filename.removeprefix(ROOT)
                    if rel.startswith("materials/"):
                        extract(old, item.filename, base / rel)
                        preserved_materials += 1
                    elif rel.startswith(("evidence/", "screenshots/")):
                        extract(old, item.filename, historical / rel)
                    elif rel.startswith("optional/legacy-dsh-svg/") and not rel.endswith(".tgz"):
                        extract(old, item.filename, base / rel)
                    elif rel in ("README-作业说明.md", "manifest.json", "SHA256SUMS.txt"):
                        extract(old, item.filename, historical / rel)
                    elif rel.startswith("source/doc/") and ("whale-haven-life-verification" in rel or "verification/whale-life-" in rel or rel.endswith(("complete-coursework-guide.md", "complete-coursework-verification.json"))):
                        extract(old, item.filename, historical / "source-documents" / rel.removeprefix("source/doc/"))
                old_registered = {item.get("path", item.get("file")): item for item in old_manifest.get("copiedFiles", [])}
                package_destinations = set()
                for file, item in old_registered.items():
                    if file and file.startswith(PRESERVED_PACKAGES) and file.endswith((".vsix", ".tgz")):
                        checked_member(old, ROOT, item)
                        extract(old, ROOT + file, base / file)
                        package_destinations.add(file)
                for item in whale_manifest.get("packages", []):
                    file, _ = checked_member(accepted, WHALE_ROOT, item)
                    require(file.startswith("packages/") and re.fullmatch(r"dsh-whale-haven-" + re.escape(args.whale_version) + r"(?:-local)?\.tgz", PurePosixPath(file).name), f"Unexpected Whale package: {file}")
                    destination = "packages/dsh-whale-haven/" + PurePosixPath(file).name
                    extract(accepted, WHALE_ROOT + file, base / destination)
                    package_destinations.add(destination)
                require(len([file for file in package_destinations if file.startswith("packages/dsh-whale-haven/")]) == 2, "Accepted ZIP must supply both public and local Whale packages")
                screenshots = []
                for item in whale_manifest.get("screenshots", []):
                    file, data = checked_member(accepted, WHALE_ROOT, item)
                    require(file.startswith("screenshots/") and PurePosixPath(file).suffix.lower() in (".png", ".jpg", ".jpeg", ".webp"), f"Unexpected native screenshot: {file}")
                    destination = "screenshots/whale-haven/current/" + PurePosixPath(file).name
                    extract(accepted, WHALE_ROOT + file, base / destination)
                    screenshots.append({"file": destination, "sha256": digest(data), "bytes": len(data)})
                require(screenshots, "Accepted native screenshots are required for the local full delivery")
                verification_file = whale_manifest.get("verificationRecord")
                require(isinstance(verification_file, str) and verification_file.startswith("source/doc/"), "Whale ZIP must name its versioned acceptance record")
                life = json.loads((base / verification_file).read_text(encoding="utf-8"))
                require(life.get("version") == args.whale_version and life.get("desktopAcceptance") is whale_manifest.get("desktopAcceptance"), "Whale acceptance record does not match the selected release/preview")
                require(life.get("implementationCommit") == whale_manifest.get("implementationCommit"), "Whale implementation commits in the ZIP/acceptance record disagree")
                source_record_path = base / "source/doc/complete-coursework-verification.json"
                source_record = json.loads(source_record_path.read_text(encoding="utf-8"))
                require({item["destination"] for item in source_record["packages"]} == package_destinations, "Current complete-coursework source record is stale: installation-package destinations differ")
                inventory = [inspect_package(base / item["destination"], item) for item in source_record["packages"]]
                require(all(item["version"] == args.whale_version for item in inventory if item["name"] == "dsh-whale-haven"), "Current source record still refers to an older Whale package")
                runtime = source_record.get("runtimeSource", {})
                if "whaleRelease" in runtime:
                    require(runtime["whaleRelease"] == args.tag, "Current source record still names an older Whale release")
                if "whaleImplementationCommit" in runtime:
                    require(runtime["whaleImplementationCommit"] == whale_manifest.get("implementationCommit"), "Current source record names a different Whale implementation")
                for item in inventory:
                    if item["name"] == "dsh-whale-haven":
                        accepted_record = life.get("localPackage" if item["buildInfo"]["localCharacterAssets"] else "publicPackage", {})
                        expected = accepted_record.get("sha256", life.get("packageSha256") if not item["buildInfo"]["localCharacterAssets"] else None)
                        require(expected == item["sha256"], "Current Whale package differs from its exact acceptance record")
                        if item["buildInfo"]["localCharacterAssets"]:
                            for name, asset_hash in current_assets.items():
                                action = CHARACTER_ACTIONS[PurePosixPath(name).name]
                                require(item["buildInfo"].get("characterHashes", {}).get(action) == asset_hash, "Local source art differs from the accepted package")
                guide = base / "source/doc/complete-coursework-guide.md"
                require(guide.is_file(), "Commit the current complete-coursework guide before release")
                require(args.whale_version in guide.read_text(encoding="utf-8"), "Commit the updated complete guide with the new Whale version")
                shutil.copyfile(guide, base / "README-作业说明.md")
                write_json(evidence / "accepted-whale-manifest.json", whale_manifest)
                write_json(evidence / "package-inventory.json", inventory)
                write_json(evidence / "inputs.json", inputs)
                extract(old, ROOT + "history/svg-software-lab1.bundle", stage / "previous.bundle")
                bundle_file = whale_manifest.get("history", {}).get("file", "history/whale-haven.bundle")
                safe_path(bundle_file)
                require(bundle_file.startswith("history/") and bundle_file.endswith(".bundle"), "Unexpected accepted history bundle")
                extract(accepted, WHALE_ROOT + bundle_file, stage / "whale.bundle")

            added_materials = []
            if args.domain_lecture:
                lecture = args.domain_lecture.resolve()
                data = lecture.read_bytes()
                require(data.startswith(b"%PDF-"), "Domain-model lecture must be a PDF")
                destination = base / "materials/Chapter9-领域模型.pdf"
                require(not destination.exists(), "Domain-model lecture destination already exists")
                destination.write_bytes(data)
                added_materials.append({"file": destination.relative_to(base).as_posix(), "bytes": len(data), "sha256": digest(data)})

            # Merge history in an isolated bare repository; never fetch into the
            # user's working repository or rewrite its published refs.
            mirror = stage / "history.git"
            old_refs = refs_in_bundle(stage / "previous.bundle", stage)
            whale_refs = refs_in_bundle(stage / "whale.bundle", stage)
            run(["git", "clone", "--quiet", "--mirror", str(stage / "previous.bundle"), str(mirror)], stage, evidence / "bundle-mirror.log")
            run(["git", "fetch", "--no-tags", str(stage / "whale.bundle"), *[f"{ref}:{ref}" for ref in whale_refs]], mirror, evidence / "bundle-merge.log")
            require(git_text(["rev-parse", f"refs/tags/{args.tag}^{{commit}}"], mirror) == args.source_commit, "Accepted tag does not point at the requested source commit")
            history_refs = sorted(set(old_refs + whale_refs))
            bundle = base / "history/svg-software-lab1.bundle"
            bundle.parent.mkdir(parents=True)
            run(["git", "bundle", "create", str(bundle), *history_refs], mirror, evidence / "bundle-create.log")
            run(["git", "bundle", "verify", str(bundle)], mirror, evidence / "bundle-verify.log")
            restored = stage / "restored"
            run(["git", "clone", "--quiet", "--branch", args.tag, str(bundle), str(restored)], stage, evidence / "bundle-clone.log")
            require(git_text(["rev-parse", "HEAD"], restored) == args.source_commit, "Restored bundle source differs")
            tracked = subprocess.check_output(["git", "ls-tree", "-r", "-z", "HEAD"], cwd=restored).split(b"\0")
            tracked_files = set()
            for entry in tracked:
                if not entry:
                    continue
                metadata, raw_name = entry.split(b"\t", 1)
                mode, kind, _ = metadata.split()
                name = raw_name.decode("utf-8")
                safe_path(name)
                require(mode in (b"100644", b"100755") and kind == b"blob", f"Unsupported tracked file type: {name}")
                original, packaged = restored / name, base / "source" / name
                require(packaged.is_file() and not packaged.is_symlink() and original.read_bytes() == packaged.read_bytes(), f"Source differs from accepted Git tag: {name}")
                require(bool(packaged.stat().st_mode & 0o111) == (mode == b"100755"), f"Source executable mode differs: {name}")
                tracked_files.add(name)
            packaged_files = {path.relative_to(base / "source").as_posix() for path in (base / "source").rglob("*") if path.is_file()}
            require(packaged_files - tracked_files == set(current_assets), "Accepted source contains unregistered non-Git additions")
            for name, expected in current_assets.items():
                require(digest((base / "source" / name).read_bytes()) == expected, f"Registered local source differs: {name}")
            committed_script = base / "source/scripts/package-integrated-coursework.py"
            require(committed_script.is_file() and committed_script.read_bytes() == running_script, "The running integration script differs from the accepted Git source; commit and accept this exact script before packaging")

            # Rebuild from a fresh lockfile install. Only compiled CLI output is
            # retained; all temporary dependencies are removed before archiving.
            source = base / "source"
            npm_command = ["npm", "ci", "--no-audit", "--no-fund"]
            if args.npm_cache:
                npm_command.extend(["--cache", str(args.npm_cache.resolve())])
            if args.offline:
                npm_command.append("--offline")
            try:
                run(npm_command, source, evidence / "cli-npm-ci.log", timeout=600)
                run(["npm", "run", "build", "--silent"], source, evidence / "cli-build.log")
                outputs = []
                commands = 'init 800 600\ncreate box n1 120 100 160 60 "开始"\nset n1 label "完整交付验证"\nundo\nstats\ntree\nsave result.svg\n'
                for mode in ("code", "config"):
                    work = stage / ("cli-" + mode)
                    work.mkdir()
                    command = ["node", str(source / "dist/src/main.js")]
                    if mode == "config":
                        command.extend(["--config", str(source / "plugins.config.json")])
                    result = run(command, work, evidence / ("cli-" + mode + ".log"), timeout=30, input_data=commands.encode("utf-8"))
                    svg = (work / "result.svg").read_bytes()
                    require(b"<svg" in svg and "开始".encode("utf-8") in svg and b"error:" not in result.stderr, f"CLI smoke failed in {mode} assembly")
                    outputs.append((result.stdout, result.stderr, svg))
                require(outputs[0] == outputs[1], "Code/config CLI assembly outputs differ")
            finally:
                shutil.rmtree(source / "node_modules", ignore_errors=True)
            for name in tracked_files:
                require((restored / name).read_bytes() == (source / name).read_bytes(), f"CLI build changed tracked source: {name}")

            summary = {"sourceCommit": args.source_commit, "sourceTag": args.tag, "whaleVersion": args.whale_version,
                       "desktopAcceptance": whale_manifest.get("desktopAcceptance"), "preview": whale_manifest.get("preview"), "materialsAdded": added_materials,
                       "materialsPreserved": preserved_materials, "trackedSourceFilesMatchGit": len(tracked_files),
                       "sourceDocumentOverrides": [], "registeredLocalCharacterSources": current_assets,
                       "freshCliLockfileInstall": True, "cliCodeConfigOutputAndSvgEqual": True, "gitBundleRestored": True,
                       "currentWhaleScreenshots": len(screenshots), "productTestsRerunDuringPackaging": False,
                       "acceptanceRecord": verification_file, "recordedNodeTests": source_record.get("nodeTests"),
                       "integrationScriptSha256": digest(running_script),
                       "paidModelCallsDuringPackaging": 0, "inputs": inputs}
            write_json(evidence / "result.json", summary)
            (evidence / "package-integrated-coursework.py").write_bytes(running_script)
            copied_files = []
            for path in sorted(base.rglob("*")):
                if path.is_file() and path.relative_to(base).parts[0] in ("materials", "packages", "optional", "evidence", "screenshots"):
                    copied_files.append({"path": path.relative_to(base).as_posix(), "bytes": path.stat().st_size, "sha256": digest(path.read_bytes())})
            manifest = {"format": 3, "date": args.date, "sourceCommit": args.source_commit, "sourceTag": args.tag,
                        "desktopAcceptance": whale_manifest.get("desktopAcceptance"), "preview": whale_manifest.get("preview"),
                        "branch": whale_manifest.get("branch"), "scope": ["plugin-based CLI", "VSCode SVG badge and Outline", "DSH Code Atlas", f"DSH Whale Haven {args.whale_version}"],
                        "distributionMode": "integrated-complete-coursework", "localOnly": True,
                        "verification": "source/doc/complete-coursework-verification.json", "packages": source_record["packages"],
                        "historyRefs": history_refs, "copiedFiles": copied_files, "screenshots": screenshots,
                        "sourceAdditions": current_assets, "packagingOverrides": [], "inputs": inputs,
                        "integrationVerification": "evidence/current/integrated-delivery/result.json",
                        "historicalEvidence": "evidence/history/previous-complete/ retains prior evidence and dates without relabelling it as current",
                        "redistribution": "Local coursework handoff includes supplied course materials and character art without confirmed public distribution permission; do not upload this ZIP publicly.",
                        "deliveryCaveat": "Published p2 remains the historical CLI-only snapshot and is not rewritten. Exact complete sources are identified by sourceCommit/sourceTag.",
                        "exclusions": ["node_modules", "private profiles/messages/backups", ".env and credentials", "Git configuration and reflogs", "unregistered local files"]}
            write_json(base / "manifest.json", manifest)
            checksums = []
            for path in sorted(base.rglob("*")):
                safe_path(path.relative_to(base).as_posix())
                require(not path.is_symlink(), f"Output symlink: {path}")
                if path.is_file():
                    checksums.append(digest(path.read_bytes()) + "  " + path.relative_to(base).as_posix())
            (base / "SHA256SUMS.txt").write_text("\n".join(checksums) + "\n", encoding="utf-8")
            output.parent.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(partial, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
                for path in sorted(base.rglob("*")):
                    if path.is_file():
                        archive.write(path, path.relative_to(stage))
            with zipfile.ZipFile(partial) as archive:
                checked_zip(archive, ROOT)
                for item in archive.infolist():
                    require(item.filename.isascii() or item.flag_bits & 0x800, f"Non-UTF-8 ZIP filename: {item.filename}")
            receipt = {**summary, "archive": str(output), "bytes": partial.stat().st_size, "files": len(checksums) + 1,
                       "sha256": digest(partial.read_bytes()), "zipIntegrityPassed": True, "allFileChecksumsPassed": True, "utf8FilenamesPassed": True}
            write_json(receipt_partial, receipt)
            shutil.copyfile(base / "README-作业说明.md", guide_partial)
            require(json.loads(receipt_partial.read_text(encoding="utf-8")) == receipt, "Temporary receipt verification failed")
            require(guide_partial.read_bytes() == (base / "README-作业说明.md").read_bytes(), "Temporary guide verification failed")
            publications = ((partial, output), (receipt_partial, receipt_path), (guide_partial, guide_path))
            require(not any(destination.exists() or destination.is_symlink() for _, destination in publications), "An output appeared during packaging; refusing to overwrite it")
            published = []
            try:
                for temporary, destination in publications:
                    # Same-directory hard links publish each complete file atomically
                    # and refuse concurrent destination creation instead of replacing it.
                    os.link(temporary, destination)
                    published.append(destination)
            except BaseException:
                for destination in reversed(published):
                    destination.unlink(missing_ok=True)
                raise
            print(json.dumps(receipt, ensure_ascii=False, indent=2))
    finally:
        for path in partials:
            path.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
