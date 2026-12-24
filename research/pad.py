"""PAD-UFES-20 v1. Data preparation only. Never reads the browser journal."""
import csv
import hashlib
import json
import random
import shutil
import time
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen

LABELS = ("ACK", "BCC", "MEL", "NEV", "SCC", "SEK")
CSV_HASH = "14d145235cedb022548257acb0d84dcd949e2c916f65d2baa7c38ed5339e9527"
FILES = {
    "metadata.csv": "fa850265-57da-48f0-ba3e-998b3e44b1f6",
    "imgs_part_1.zip": "1cc2f71f-20a2-412d-b746-a9b9bc20c966",
    "imgs_part_2.zip": "559a60ed-5504-475d-996c-6a8bc253b5e7",
    "imgs_part_3.zip": "34dcdf8e-e5f1-4b35-aa0b-5135051ff852",
}
URL = "https://data.mendeley.com/public-files/datasets/zr7vgbcyr2/files/{}/file_downloaded"


def download(root, name):
    """Stream one official file. Resume only if the server honors the byte range."""
    root = Path(root)
    root.mkdir(exist_ok=True, parents=True)
    dest = root / name
    part = root / (name + ".part")
    if dest.is_file():
        return dest
    for attempt in range(3):
        try:
            offset = part.stat().st_size if part.exists() else 0
            request = Request(URL.format(FILES[name]))
            if offset:
                request.add_header("Range", f"bytes={offset}-")
            with urlopen(request, timeout=180) as response:
                resume = response.status == 206
                if resume and not response.headers.get("Content-Range", "").startswith(f"bytes {offset}-"):
                    raise OSError("Unexpected byte range")
                total = int(response.headers.get("Content-Length", 0))
                if not resume:
                    offset = 0
                print(f"{name} starting at {offset // 1048576} MiB", flush=True)
                with part.open("ab" if resume else "wb") as target:
                    chunks = 0
                    while chunk := response.read(1024*1024):
                        target.write(chunk)
                        chunks += 1
                        if chunks % 128 == 0:
                            print(f"  {target.tell() // 1048576} MiB", flush=True)
            if total and part.stat().st_size != offset + total:
                raise OSError("Incomplete transfer")
            if name.endswith(".zip") and not zipfile.is_zipfile(part):
                part.unlink()
                raise OSError("The server did not return a ZIP file")
            if name == "metadata.csv" and hashlib.sha256(part.read_bytes()).hexdigest() != CSV_HASH:
                part.unlink()
                raise OSError("Unexpected metadata version")
            part.replace(dest)
            return dest
        except (OSError, EOFError) as err:
            print(f"{name} transfer issue: {err}")
            if attempt == 2:
                raise
            time.sleep(3*(attempt+1))


def split_csv(path):
    """Assign a patient once, stratifying by their rarest diagnosis."""
    data = Path(path).read_bytes()
    if hashlib.sha256(data).hexdigest() != CSV_HASH:
        raise ValueError("Expected the unmodified official PAD-UFES-20 v1 CSV")
    rows = list(csv.DictReader(data.decode('utf-8-sig').splitlines()))
    if len({r['img_id'] for r in rows}) != len(rows) or len(rows) != 2298:
        raise ValueError("Missing or repeated photo ID")
    by_patient = defaultdict(set)
    pair_label = {}
    for row in rows:
        p, label = row['patient_id'], row['diagnostic']
        pair = (p, row['lesion_id'])
        if not p or label not in LABELS or pair_label.setdefault(pair, label) != label:
            raise ValueError("Missing patient, invalid class or conflicting labels")
        by_patient[p].add(label)
    freq = Counter(label for labels in by_patient.values() for label in labels)
    strata = defaultdict(list)
    for patient, labels in by_patient.items():
        strata[min(labels, key=lambda x: (freq[x], x))].append(patient)
    rng = random.Random(42)
    which = {}
    for label in sorted(strata):
        group = sorted(strata[label])
        rng.shuffle(group)
        n = round(len(group)*0.15)
        for j, patient in enumerate(group):
            which[patient] = 'test' if j < n else 'val' if j < 2*n else 'train'
    splits = {s: [] for s in ('train', 'val', 'test')}
    for row in rows:
        splits[which[row['patient_id']]].append(row)
    if any(set(x['diagnostic'] for x in part) != set(LABELS) for part in splits.values()):
        raise ValueError("A split is missing a class")
    return splits


def counts(splits):
    return {name: {
        "patients": len({r['patient_id'] for r in rows}),
        "patient_lesion_pairs": len({(r['patient_id'], r['lesion_id']) for r in rows}),
        "images": len(rows), "images_by_label": dict(sorted(Counter(r['diagnostic'] for r in rows).items()))
    } for name, rows in splits.items()}


def unpack(archive, dest, expected):
    """Copy only named study PNGs, without trusting paths from an archive."""
    dest = Path(dest)
    dest.mkdir(exist_ok=True, parents=True)
    with zipfile.ZipFile(archive) as z:
        for info in z.infolist():
            key = Path(info.filename).name
            if key not in expected or '__MACOSX' in info.filename:
                continue
            if info.file_size > 100_000_000:
                raise ValueError("Unexpected image size")
            path = dest / key
            if path.exists() and path.stat().st_size == info.file_size:
                continue
            temp = path.with_suffix(".part")
            with z.open(info) as src, temp.open("wb") as out:
                shutil.copyfileobj(src, out)
            temp.replace(path)


def get_images(root, splits):
    root = Path(root)
    images = root / "images"
    expected = {r['img_id'] for rows in splits.values() for r in rows}
    for name in list(FILES)[1:]:
        if all((images / key).is_file() for key in expected):
            break
        unpack(download(root, name), images, expected)
    missing = sum(not (images / key).is_file() for key in expected)
    if missing:
        raise ValueError(f"{missing} images missing. Training stopped.")
    print(f"{len(expected)} expected files present.")
    return images


if __name__ == "__main__":
    import sys
    print(json.dumps(counts(split_csv(sys.argv[1])), indent=2))
