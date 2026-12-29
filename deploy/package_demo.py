"""Package a tested build using only the files mounted by Compose and the hosting tools."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
output = root / "target/ConsentChain-demo.zip"
output.parent.mkdir(exist_ok=True)
files = [
    "deploy/README.md", "deploy/compose.yaml", "deploy/nginx.conf",
    "deploy/init.sh", "deploy/Caddyfile", "deploy/generate_env.py", "deploy/smoke.mjs",
    "docs/databaseScripts/bank_data_seed.sql",
    "aggregator-service/target/aggregator-service-0.0.1-SNAPSHOT.jar",
    "bank-service/target/bank-service-0.0.1-SNAPSHOT.jar",
    "frontend/dist/index.html", "frontend/dist/favicon.svg", "frontend/dist/icons.svg",
]
assets = sorted((root / "frontend/dist/assets").glob("*"))
if not assets or not all((root / name).is_file() for name in files):
    raise SystemExit("Build both Java services and the frontend before packaging.")
for asset in assets:
    if asset.is_file() and not asset.is_symlink() and asset.suffix in {
        ".css", ".js", ".woff2", ".png", ".webp", ".svg", ".jpg", ".ico"
    }:
        files.append(asset.relative_to(root).as_posix())
with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=1) as archive:
    for name in files:
        archive.write(root / name, name)
with ZipFile(output) as archive:
    if archive.testzip() is not None:
        raise SystemExit("Archive integrity check failed")
print(f"Verified {len(files)} files in {output}")
