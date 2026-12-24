import itertools
import json
import os
import sys
import unittest
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'research'))
from pad import counts, split_csv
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
