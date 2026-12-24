"""Reproducible six-class CPU benchmark. Never for individual medical use."""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.metrics import classification_report, confusion_matrix, f1_score
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from pad import LABELS, split_csv, get_images


def features(path):
    """Summarize colour and contrast at several scales, without reading metadata."""
    with Image.open(path) as img:
        image = img.convert("RGB").resize((128, 128), Image.Resampling.BILINEAR)
        rgb = np.asarray(image, dtype=np.float32) / 255
        hsv = np.asarray(image.convert("HSV"), dtype=np.float32) / 255
    light = rgb @ np.array([.299, .587, .114], dtype=np.float32)
    planes = np.dstack((rgb, hsv[:, :, 1:], rgb[:, :, 0]-rgb[:, :, 1],
                        rgb[:, :, 1]-rgb[:, :, 2], light))
    values = []
    for start in (0, 24, 48):
        region = planes[start:128-start, start:128-start, :]
        for p in [region.mean((0,1)), region.std((0,1)),
                  *np.percentile(region, (5, 25, 75, 95), axis=(0,1))]:
            values.extend(p)
        for scale in (1, 3, 8):
            gray = region[:, :, -1]
            detail = np.abs(gray-gaussian_filter(gray, scale))
            values.extend([detail.mean(), detail.std(), *np.percentile(detail, [75,95])])
    return np.array(values)


def evaluate(rows, prob):
    """Average probabilities across views of each patient/lesion pair."""
    by_pair = defaultdict(list)
    actual = {}
    for row, prediction in zip(rows, prob, strict=True):
        key = (row['patient_id'], row['lesion_id'])
        by_pair[key].append(prediction)
        actual[key] = row['diagnostic']
    y = [actual[key] for key in by_pair]
    pred = [LABELS[np.argmax(np.mean(p, axis=0))] for p in by_pair.values()]
    return {
        "patient_lesion_pairs": len(y),
        "macro_f1": float(f1_score(y, pred, labels=LABELS, average="macro", zero_division=0)),
        "by_label": classification_report(y, pred, labels=LABELS, output_dict=True, zero_division=0),
        "confusion_true_rows": confusion_matrix(y, pred, labels=LABELS).tolist()
    }


def run(root, output):
    split = split_csv(root / "metadata.csv")
    images = get_images(root, split)
    def extract(row):
        return features(images / row['img_id'])
    with ThreadPoolExecutor(4) as pool:
        x = {s: np.asarray(list(pool.map(extract, data))) for s,data in split.items()}
    y = np.array([r['diagnostic'] for r in split['train']])
    # Both candidates and all settings are fixed before scoring the validation set.
    candidates = {
        "extra_trees": ExtraTreesClassifier(n_estimators=400, class_weight="balanced",
                                            random_state=42, n_jobs=4),
        "mlp": make_pipeline(StandardScaler(), MLPClassifier(
            hidden_layer_sizes=(96,32), alpha=0.1, max_iter=120, random_state=42))
    }
    results = {"class_order": LABELS, "validation": {}}
    for name, model in candidates.items():
        print(f"Training {name}", flush=True)
        model.fit(x['train'], y)
        assert tuple(model.classes_) == LABELS
        results["validation"][name] = evaluate(split['val'], model.predict_proba(x['val']))
        print(name, results["validation"][name]["macro_f1"])
    selected = max(candidates, key=lambda name: results["validation"][name]["macro_f1"])
    results["selected"] = selected
    results["test"] = evaluate(split['test'], candidates[selected].predict_proba(x['test']))
    output.parent.mkdir(exist_ok=True, parents=True)
    output.write_text(json.dumps(results, indent=2)+'\n')
    import joblib
    joblib.dump(candidates[selected], output.parent / 'cpu_baseline.joblib', compress=3)
    print(selected, "test macro F1", results["test"]["macro_f1"])


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("--output", type=Path, default=Path("runs/metrics.json"))
    args=parser.parse_args()
    run(args.root,args.output)
