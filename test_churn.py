import unittest
from churn import load_data, split_data, FEATURES, evaluate
import numpy as np


class Checks(unittest.TestCase):
    def test_split(self):
        df = load_data()
        train, test, _ = split_data(df)
        self.assertEqual(len(train)+len(test), len(df))
        self.assertFalse(set(train.index) & set(test.index))
        self.assertTrue(train[FEATURES].merge(test[FEATURES], how='inner').empty)
        self.assertFalse(set(FEATURES) & {'Churn', 'Status', 'Age', 'Age Group', 'Customer Value'})

    def test_known_ranking(self):
        sample = load_data().head(5).copy()
        sample['Churn'] = [1,0,1,0,0]

        class Fixed:
            def predict_proba(self, X):
                p = np.array([.95,.8,.75,.2,.1])
                return np.column_stack((1-p,p))

        m, r = evaluate(Fixed(), sample)
        self.assertEqual(m['churners'], 2)
        self.assertEqual(r.found.tolist(), [1,1,2,2,2])
        self.assertAlmostEqual(r.iloc[0].lift, 2.5)
        self.assertAlmostEqual(r.iloc[-1].lift, 1)


if __name__ == '__main__':
    unittest.main()
