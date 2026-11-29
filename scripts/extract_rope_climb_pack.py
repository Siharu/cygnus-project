#!/usr/bin/env python3
"""Extract the rope-climb sprite frames into browser-loadable PNG assets."""
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
import json

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "assets/drifter_player_complete_animations_8d/drifter_rope_climb_frames_60.zip"
DEST = ROOT / "assets/drifter_player_complete_animations_8d/rope_climb_frames"


def main():
    if not ARCHIVE.is_file():
        raise SystemExit(f"Missing rope animation archive: {ARCHIVE}")

    with ZipFile(ARCHIVE) as zf:
        pngs = [i for i in zf.infolist() if not i.is_dir() and PurePosixPath(i.filename).suffix.lower() == ".png"]
        if not pngs:
            raise SystemExit("The rope animation archive contains no PNG frames.")

        first_parts = [PurePosixPath(i.filename).parts for i in pngs]
        common_root = first_parts[0][0] if all(p and p[0] == first_parts[0][0] for p in first_parts) else None
        extracted = []
        seen = set()

        for info in pngs:
            source = PurePosixPath(info.filename)
            if source.is_absolute() or any(part in ("", ".", "..") for part in source.parts):
                raise SystemExit(f"Unsafe archive path: {info.filename}")
            parts = source.parts[1:] if common_root and len(source.parts) > 1 else source.parts
            if not parts:
                raise SystemExit(f"Invalid archive path: {info.filename}")
            rel = PurePosixPath(*parts)
            if rel.as_posix() in seen:
                raise SystemExit(f"Duplicate extracted path: {rel}")
            seen.add(rel.as_posix())
            target = DEST.joinpath(*rel.parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(zf.read(info))
            extracted.append({"path": rel.as_posix(), "bytes": info.file_size, "source": info.filename})

    extracted.sort(key=lambda item: item["path"].lower())
    DEST.mkdir(parents=True, exist_ok=True)
    manifest = {"asset": "drifter_player_rope_climb", "frame_size": [64, 96], "frame_count": len(extracted), "files": extracted}
    (DEST / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\\n", encoding="utf-8")
    print(f"Extracted {len(extracted)} rope-climb PNG frames to {DEST.relative_to(ROOT)}")
    for item in extracted:
        print(item["path"])


if __name__ == "__main__":
    main()
