# DermaTrace AI

A skin photo journal in English, हिन्दी and मराठी. Keep dated photos and symptoms together, compare two visits, and prepare a report for a dermatologist.

**The journal has no diagnostic model.** It cannot identify or rule out cancer. For a growing, changing or bleeding spot, [see a dermatologist promptly](https://www.aad.org/public/diseases/skin-cancer).

## Try the journal

Run from the repository root with Python 3.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local app](http://127.0.0.1:8000/). No build step or API key is required.

1. Tap **Add photo** and select a JPG, PNG or WebP image up to 20 MB.
2. Review the preview. Choose **Use photo** or **Choose another**. Warnings about focus, exposure or a possible document are optional.
3. Enter a body area and the photo date. Add any notes or observations and select **Save entry**.
4. Add a second photo of the same area. Open **Compare** to view both dates or use the slider. Return to the timeline to edit or delete individual entries.
5. Open **Reports**, choose one area or all areas, and select **Download PDF**. Turn off **Include photos** for notes only. Each PDF page is an image so mixed-script notes keep their layout. The text is not searchable.

The journal starts empty. Capture hints use local contrast, repeated strokes and exposure clipping. They can be wrong. Lighting, angle and framing can make changes look larger or smaller in the manual comparison.

### Privacy

Photos and notes stay in IndexedDB in this browser profile on this site. Images are redrawn as JPEGs with a maximum long edge of 1,600 pixels. Anyone with access to the same browser profile can open saved entries. Clearing site data or ending a private session can erase them. There is no cloud sync or restorable backup. Deleting a journal entry leaves exported PDFs on your device. Keep them secure. Never commit personal images or reports.

## Research benchmark

[Notebook in Colab](https://colab.research.google.com/github/radhika23s/DermaTrace-AI/blob/main/research/DermaTrace.ipynb) · [EfficientNet scores](research/efficientnet_metrics.json) · [MLP and Extra Trees scores](research/cpu_metrics.json) · [Split counts](research/split_counts.json)

### Validation first

EfficientNet-B0 achieved **61.6% validation macro F1**, up **15.3 percentage points** from the MLP on the same 284 patient–lesion pairs. Macro F1 gives each of the six classes equal weight.

| Model | Image features | Validation macro F1 |
| --- | --- | ---: |
| Extra Trees | Colour and texture summaries | 39.8% |
| MLP | Colour and texture summaries | 46.3% |
| EfficientNet-B0 with a linear classifier | 1,280 features from a frozen ImageNet encoder | 61.6% |

The earlier run selected the MLP over Extra Trees using validation macro F1. For EfficientNet-B0, only the linear classifier was trained. Epoch 5 had the highest validation macro F1 across 20 epochs. We fixed the checkpoint before scoring the test set.

### Test results

**The MLP had already used this test set once.** These results compare two models on the same 295 patient–lesion pairs from 206 patients. An independent cohort would be needed to assess generalization.

| Metric | MLP | EfficientNet-B0 |
| --- | ---: | ---: |
| Macro F1 | 37.6% | 53.2% |
| Accuracy | 59.0% (174/295) | 63.4% (187/295) |
| Melanoma (MEL) correct | 0/5 | 1/5 |
| Squamous cell carcinoma (SCC) correct | 0/22 | 4/22 |
| Basal cell carcinoma (BCC) correct | 70/100 | 58/100 |
| ACK correct | 77/107 | 79/107 |
| NEV correct | 15/30 | 24/30 |
| SEK correct | 12/31 | 21/31 |

EfficientNet-B0 misclassified 4 of 5 melanoma pairs and 18 of 22 SCC pairs. Its BCC count fell by 12. The counts measure exact six-class matches. They cannot establish how reliably a screening tool detects cancer. Both models are for research only and remain separate from the journal.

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

### Reproduce the baselines

Use Python 3.12 and allow approximately 8 GB for downloads and extraction. Dependencies below match the measured run. Re-running may give slightly different scores on different numerical libraries or hardware.

```sh
python -m pip install -r research/requirements.txt
python -c "from research.pad import download; download('data', 'metadata.csv')"
python research/pad.py data/metadata.csv
python research/baseline.py data
```

The script fetches missing archives and writes aggregate scores and the selected research checkpoint under the ignored `runs/` directory. Keep model files outside the public web directory.

### Reproduce the EfficientNet run

Open [the notebook](research/DermaTrace.ipynb) in Colab or a local Jupyter kernel. Run the cells in order. The notebook downloads any missing data directly into the runtime. Set `PAD_ROOT` to reuse a directory containing `metadata.csv` and `images/`.

For the measured CPU run we used the packages above, PyTorch 2.10.0+cpu, torchvision 0.25.0+cpu, four CPU threads and a single-process image loader. The notebook writes aggregate metrics and the classifier weights to `runs/efficientnet/`. The saved classifier requires the matching ImageNet encoder. Keep the weights private.

## Tests

```sh
node --test tests/journal.test.mjs
PAD_META=data/metadata.csv python tests/test_research.py
```

Use Node.js 24 for the journal tests. In PowerShell set `$env:PAD_META = 'data/metadata.csv'` before running the Python tests. With no metadata path the split test is skipped.

The journal uses locally hosted DM Sans, Fraunces and Noto Sans Devanagari, with their SIL Open Font Licenses included in `dist/assets/`.
