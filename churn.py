from pathlib import Path
import hashlib
import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedGroupKFold, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import average_precision_score, roc_auc_score

ROOT = Path(__file__).resolve().parent
SEED = 42
FEATURES = ['Call Failure', 'Complains', 'Subscription Length', 'Charge Amount',
            'Seconds of Use', 'Frequency of use', 'Frequency of SMS',
            'Distinct Called Numbers', 'Tariff Plan']


def load_data():
    file = ROOT / 'data' / 'Customer Churn.csv'
    digest = hashlib.sha256(file.read_bytes()).hexdigest()
    if digest != '90d5fb6bd1630cd4de4b4d28fcf8b4cb92a8f6ab7484605b0799d47386f7dbe1':
        raise ValueError('Expected the original UCI CSV. Check the file and line endings.')
    df = pd.read_csv(file)
    df.columns = df.columns.str.split().str.join(' ')
    assert df.shape == (3150, 14) and not df.isna().any().any()
    assert set(df.Churn) == {0, 1}
    return df


def split_data(df):
    # Group by the exact predictors available to the model, never by the target.
    groups = df.groupby(FEATURES, sort=False).ngroup()
    splitter = StratifiedGroupKFold(5, shuffle=True, random_state=SEED)
    train, test = next(splitter.split(df[FEATURES], df.Churn, groups))
    assert not set(groups.iloc[train]).intersection(groups.iloc[test])
    return df.iloc[train].copy(), df.iloc[test].copy(), groups.iloc[train]


def fit_models(train, groups):
    candidates = {
        'Logistic regression': make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
        'Random forest': RandomForestClassifier(n_estimators=250, min_samples_leaf=4,
                                               random_state=SEED, n_jobs=1),
    }
    folds = StratifiedGroupKFold(5, shuffle=True, random_state=SEED + 1)
    X, y = train[FEATURES], train.Churn
    scores = {}
    for name, model in candidates.items():
        scores[name] = cross_val_score(model, X, y, groups=groups, cv=folds,
                                       scoring='average_precision')
    winner = max(scores, key=lambda name: scores[name].mean())
    return winner, candidates[winner].fit(X, y), pd.DataFrame(scores)


def evaluate(model, test):
    y = test.Churn.to_numpy()
    score = model.predict_proba(test[FEATURES])[:, 1]
    # Fixed random tie-break independent of the observed outcome.
    tie = np.random.default_rng(SEED).random(len(y))
    order = np.lexsort((tie, -score))
    captured = y[order].cumsum()
    n, positives = len(y), int(y.sum())
    k = np.arange(1, n + 1)
    ranks = pd.DataFrame({'reviewed': k, 'found': captured, 'precision': captured/k,
                          'recall': captured/positives, 'random_expected': k*positives/n,
                          'lift': (captured/k)/(positives/n)})
    assert captured[-1] == positives and np.all(np.diff(captured) >= 0)
    metrics = {'test_rows': n, 'churners': positives, 'prevalence': positives/n,
               'average_precision': average_precision_score(y, score),
               'roc_auc': roc_auc_score(y, score)}
    return metrics, ranks
