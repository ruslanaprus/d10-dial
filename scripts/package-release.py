"""Package the verified static site at the ZIP root, without local file metadata."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
RELEASE = ROOT / "release"


def package_release():
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    name = f"{package['name']}-{package['version']}.zip"
    files = sorted(path for path in DIST.rglob("*") if path.is_file())
    required = {"index.html", "manifest.webmanifest", "sw.js", "third-party-notices.txt"}
    if not required.issubset(path.relative_to(DIST).as_posix() for path in files):
        raise SystemExit("Incomplete production build. Run pnpm package:release.")

    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for path in files:
            relative = path.relative_to(DIST)
            if any(part.startswith(".") for part in relative.parts):
                continue
            entry = ZipInfo(relative.as_posix())
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)

    RELEASE.mkdir(exist_ok=True)
    data = output.getvalue()
    (RELEASE / name).write_bytes(data)
    checksum = f"{sha256(data).hexdigest()}  {name}\n"
    (RELEASE / f"{name}.sha256").write_text(checksum, encoding="ascii")
    print(f"Created release/{name} ({len(data):,} bytes)")
    print(checksum, end="")


if __name__ == "__main__":
    package_release()
