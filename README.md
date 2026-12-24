# DermaTrace AI

A skin photo journal in English, हिन्दी and मराठी. Keep dated photos and symptoms together, compare two visits, and prepare a report for a dermatologist.

**The journal has no diagnostic model.** It cannot identify or rule out cancer. For a growing, changing or bleeding spot, [see a dermatologist promptly](https://www.aad.org/public/diseases/skin-cancer).

## Try the journal

Run from the repository root with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local app](http://127.0.0.1:8000/). No build step or API key is required.

1. Select **Compare** and try the slider on the synthetic example photos.
2. Choose **New entry**, attach a JPG, PNG or WebP image, name the area, and add optional observations.
3. Save a second entry for the same area. Open its timeline to review, edit or delete entries.
4. Open **Reports**, select the areas to include, and choose **Print / Save PDF**. Photos can be excluded.

The on-device quality hints use brightness and local contrast. They cannot judge clinical image quality. The slider compares unregistered views manually. Lighting, camera angle and framing can make differences appear larger or smaller.

### Privacy

The app redraws images as JPEGs with a maximum long edge of 1,600 pixels and keeps entries in IndexedDB. It has no analytics, remote photo store or cloud sync. The same browser profile can access saved entries. Browser cleanup, private browsing or a different site address may make them unavailable. Store sensitive exports securely. Never commit a personal journal, clinical images or reports to the repository.

## Research benchmark

[Open the separate EfficientNet experiment in Colab](https://colab.research.google.com/github/radhika23s/DermaTrace-AI/blob/main/research/DermaTrace.ipynb) · [View CPU metrics](research/cpu_metrics.json) · [Inspect split counts](research/split_counts.json)

The notebook fetches original files into the runtime. A laptop download or Google Drive mount is optional. The EfficientNet experiment is prepared for a GPU run. The table below reports completed **CPU experiments** only.

| Image classifier | Validation macro F1 | Test macro F1 | Test accuracy |
| --- | ---: | ---: | ---: |
| Extra Trees | 39.8% | Unevaluated | Unevaluated |
| Two-hidden-layer MLP | 46.3% | 37.6% | 59.0% |

Both classifiers use pixel-derived colour and texture summaries. We chose the MLP using validation macro F1 and scored it on 295 held-out patient–lesion pairs from 206 patients. Macro F1 gives each of six classes equal weight.

**Critical limitation** — The MLP correctly classified 0 of 5 melanoma pairs and 0 of 22 squamous cell carcinoma pairs in the test set. These are exact six-class results. They do not measure the sensitivity of a binary cancer screening test. The model is unsuitable for medical use.

### Data and evaluation

Pacheco et al., [PAD-UFES-20, Mendeley Data v1](https://doi.org/10.17632/zr7vgbcyr2.1), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The repository includes aggregate metrics and code. All journal examples are synthetic, independent of the clinical dataset.

| Partition | Patients | Images | Patient–lesion pairs |
| --- | ---: | ---: | ---: |
| Training | 961 | 1,601 | 1,312 |
| Validation | 206 | 334 | 284 |
| Test | 206 | 363 | 295 |

- Each patient stays in one partition. The split uses a fixed seed and the rarest class recorded for each patient to balance groups.
- Lesion numbers repeat across patients. We average predictions for each unique combination of patient and lesion number. This yields 1,891 pairs from 1,641 distinct numeric lesion IDs.
- All 2,298 files decoded successfully. Exact decoded RGB duplicates occur within partitions. No identical RGB images were found across partitions. This check does not detect near duplicates.
- Only 11 image records list Fitzpatrick type V or VI, and 804 omit the field. The Brazilian cohort cannot establish performance for Indian users or across skin tones. It also does not provide longitudinal change labels.

### Reproduce the CPU benchmark

Use Python 3.12 and allow approximately 8 GB for downloads and extraction. Dependencies below match the measured run. Re-running may give slightly different scores on different numerical libraries or hardware.

```sh
python -m pip install -r research/requirements.txt
python -c "from research.pad import download; download('data', 'metadata.csv')"
python research/pad.py data/metadata.csv
python research/baseline.py data
```

The script fetches missing archives and writes aggregate scores and the selected research checkpoint under the ignored  `runs/` directory. Keep model files outside the public web directory.

## Tests

```sh
node --test tests/journal.test.mjs
PAD_META=data/metadata.csv python tests/test_research.py
```

Use Node.js 24 for the journal tests. In PowerShell set `$env:PAD_META = 'data/metadata.csv'` before running the Python tests. With no metadata path the split test is skipped.

The journal uses locally hosted DM Sans and Fraunces, with their SIL Open Font Licenses included in `dist/assets/`.
