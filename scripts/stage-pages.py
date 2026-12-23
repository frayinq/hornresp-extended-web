"""Stage production plus trusted branch snapshots without running preview code."""
import html
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

STORAGE = re.compile(r'(["\'])(hornresp\.[a-zA-Z0-9_.-]+)\1')
CORE = {"index.html", "revision.json", "solver.zip"}
VENDOR = {"LICENSE", "pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "pyodide-lock.json", "python_stdlib.zip"}


def copy_safe(source, dest):
    if source.is_symlink() or not source.is_file():
        raise ValueError(f"Not a regular site input: {source}")
    shutil.copyfile(source, dest)


def stage(branch, source, dest):
    source = source.resolve(strict=True)
    commit = subprocess.check_output(["git", "-C", str(source), "rev-parse", "HEAD"], text=True).strip()
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise ValueError("Invalid commit ID")
    dest.mkdir(parents=True, exist_ok=branch == "main")
    names = CORE | {p.name for p in source.iterdir() if p.suffix in {".css", ".js"}}
    for name in sorted(names):
        copy_safe(source / name, dest / name)
    if (source / "vendor").exists():
        vend = source / "vendor"
        if vend.is_symlink() or not vend.is_dir():
            raise ValueError("Invalid vendor directory")
        (dest / "vendor").mkdir()
        for name in sorted(VENDOR):
            if (vend / name).is_file():
                copy_safe(vend / name, dest / "vendor" / name)

    # A release and every preview should load assets with their actual commit
    # revision. Keep the preview-only storage namespaces and banner separate.
    old = json.loads((dest / "revision.json").read_text(encoding="utf-8"))["revision"]
    index = dest / "index.html"
    index.write_text(index.read_text(encoding="utf-8").replace(old, commit[:16]), encoding="utf-8")
    (dest / "revision.json").write_text(json.dumps({"revision": commit[:16]}) + "\n", encoding="utf-8")

    if branch != "main":
        for name in sorted(names):
            if not (name.endswith(".js") or name == "index.html"):
                continue
            p = dest / name
            text = p.read_text(encoding="utf-8")
            text = STORAGE.sub(lambda m: f"{m[1]}preview.{branch}.{m[2]}{m[1]}", text)
            if name == "index.html":
                label = html.escape(branch)
                text = text.replace("<title>Hornresp Preview</title>", f"<title>Hornresp Preview · {label}</title>", 1)
                banner = (f'<div role="note" style="padding:.4em .8em;background:#583d14;color:#fff;'
                          f'font:600 13px system-ui">Branch preview: {label} · {commit[:7]}</div>')
                text, count = re.subn(r"(<body(?:\s[^>]*)?>)", lambda m: m[1] + banner, text, count=1, flags=re.I)
                if count != 1:
                    raise ValueError("Missing page body for preview banner")
            p.write_text(text, encoding="utf-8")
    (dest / "build-info.json").write_text(json.dumps({"branch": branch, "commit": commit}) + "\n", encoding="utf-8")


if __name__ == "__main__":
    dest, main, fray, aaron = map(Path, sys.argv[1:])
    if dest.exists():
        raise SystemExit("Destination must not already exist")
    stage("main", main, dest)
    stage("fray", fray, dest / "preview" / "fray")
    stage("aaron", aaron, dest / "preview" / "aaron")
