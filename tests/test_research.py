import itertools
import json
import os
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'research'))
from pad import LABELS, counts, split_csv
from baseline import evaluate


class TestResearch(unittest.TestCase):
    def test_lesion_ids_are_patient_specific(self):
        rows = [dict(patient_id=p, lesion_id="4", diagnostic=y) for p, y in
                [('A','ACK'), ('A','ACK'), ('B','BCC')]]
        probabilities = np.array([[.2,.8,0,0,0,0],[.95,.05,0,0,0,0],[.2,.8,0,0,0,0]])
        result = evaluate(rows, probabilities)
        self.assertEqual(result["patient_lesion_pairs"], 2)
        self.assertEqual(result["by_label"]["accuracy"], 1.)

    def test_reported_numbers(self):
        results = json.loads((ROOT/'research/cpu_metrics.json').read_text())
        selected = max(results["validation"], key=lambda n:results["validation"][n]['macro_f1'])
        self.assertEqual(results["selected"], selected)
        for result in [*results["validation"].values(),results["test"]]:
            matrix = np.asarray(result["confusion_true_rows"])
            self.assertEqual(matrix.sum(), result['patient_lesion_pairs'])
            self.assertAlmostEqual(matrix.trace()/matrix.sum(), result['by_label']['accuracy'])
            self.assertAlmostEqual(np.mean(2*matrix.diagonal()/(matrix.sum(0)+matrix.sum(1))),result['macro_f1'])

    def test_efficientnet_selection(self):
        result = json.loads((ROOT/'research/efficientnet_metrics.json').read_text())
        self.assertEqual(result['labels'],list(LABELS))
        curve = result['validation_macro_f1_history']
        self.assertEqual(len(curve),20)
        self.assertEqual(result['epoch'],1+curve.index(max(curve)))
        self.assertAlmostEqual(result['validation_macro_f1'],max(curve))
        self.assertAlmostEqual(result['validation']['macro_f1'],max(curve))

    def test_efficientnet_metrics(self):
        result = json.loads((ROOT/'research/efficientnet_metrics.json').read_text())
        old = json.loads((ROOT/'research/cpu_metrics.json').read_text())
        self.assertEqual(result['labels'],old['class_order'])
        for key,baseline in [('validation',old['validation']['mlp']),('test',old['test'])]:
            block = result[key]
            matrix = np.array(block['confusion_true_rows'])
            self.assertEqual(matrix.shape,(6,6))
            np.testing.assert_array_equal(matrix.sum(1),np.array(baseline['confusion_true_rows']).sum(1))
            self.assertEqual(matrix.sum(),block['patient_lesion_pairs'])
            self.assertAlmostEqual(matrix.trace()/matrix.sum(),block['by_label']['accuracy'])
            scores = 2*matrix.diagonal()/(matrix.sum(0)+matrix.sum(1))
            self.assertAlmostEqual(scores.mean(),block['macro_f1'])
            for i,label in enumerate(LABELS):
                report = block['by_label'][label]
                self.assertEqual(report['support'],matrix[i].sum())
                self.assertAlmostEqual(report['recall'],matrix[i,i]/matrix[i].sum())
                self.assertAlmostEqual(report['f1-score'],scores[i])

    def test_notebook_code_compiles(self):
        nb = json.loads((ROOT/'research/DermaTrace.ipynb').read_text())
        for i,cell in enumerate(nb['cells']):
            if cell['cell_type']=='code':
                compile(''.join(cell['source']),f'cell-{i}','exec')

    @unittest.skipUnless(os.getenv('PAD_META'), 'Set PAD_META to check the original CSV')
    def test_patient_split(self):
        split = split_csv(os.environ['PAD_META'])
        self.assertEqual(counts(split),json.loads((ROOT/'research/split_counts.json').read_text()))
        for a,b in itertools.combinations(split.values(),2):
            for key in ['patient_id','img_id']:
                self.assertFalse({r[key] for r in a}&{r[key] for r in b})
        self.assertEqual(sum(len(rows) for rows in split.values()),2298)

if __name__=='__main__':
    unittest.main()
