"""Run from the repository root with python run.py."""
import json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import PercentFormatter
from churn import FEATURES, ROOT, load_data, split_data, fit_models, evaluate


def run():
    data = load_data()
    train, test, groups = split_data(data)
    name, model, cv = fit_models(train, groups)
    metrics, ranks = evaluate(model, test)
    # Export the fitted forest for exact, local browser inference.
    forest = {
        'features': FEATURES,
        'bounds': {f: [int(train[f].min()), int(train[f].max())] for f in FEATURES},
        'defaults': {f: int(train[f].median()) for f in FEATURES},
        'trees': [],
        'samples': [dict(label=label, values={f: int(row[f]) for f in FEATURES})
                    for label, (_, row) in zip(['Example A', 'Example B', 'Example C'],
                        train.loc[[train.index[0], train[train.Complains == 1].index[0],
                                   train[train['Tariff Plan'] == 2].index[0]]].iterrows())],
    }
    for estimator in model.estimators_:
        tree = estimator.tree_
        forest['trees'].append(dict(feature=tree.feature.tolist(),
            threshold=tree.threshold.tolist(), left=tree.children_left.tolist(),
            right=tree.children_right.tolist(),
            value=[float(v[0, 1] / v[0].sum()) for v in tree.value]))
    (ROOT / 'forest.json').write_text(json.dumps(forest, separators=(',', ':')), encoding='utf8')
    (ROOT / 'results' / 'prediction-checks.json').write_text(json.dumps({
        'inputs': test[FEATURES].to_dict('records'),
        'scores': model.predict_proba(test[FEATURES])[:, 1].tolist()
    }), encoding='utf8')

    out = ROOT / 'results'
    out.mkdir(exist_ok=True)
    cv.to_csv(out / 'validation.csv', index_label='fold_index')
    ranks.to_csv(out / 'capacity.csv', index=False)
    summary = dict(metrics=metrics, winner=name, cv=cv.mean().to_dict(),
                   complaints=train.groupby('Complains').Churn.mean().tolist(),
                   cv_folds={name: cv[name].tolist() for name in cv.columns})
    (out / 'metrics.json').write_text(json.dumps(summary, indent=2), encoding='utf8')
    template = (ROOT / 'report-template.html').read_text(encoding='utf-8-sig')
    import numpy as np
    scores = model.predict_proba(test[FEATURES])[:, 1]
    order = np.lexsort((np.random.default_rng(42).random(len(test)), -scores))
    customers = []
    for position, i in enumerate(order):
        row = test.iloc[i]
        customers.append(dict(id=f'T-{test.index[i]+1:04d}', rank=position+1,
                              score=float(scores[i]), churn=int(row.Churn),
                              complaints=int(row.Complains), plan=int(row['Tariff Plan']),
                              tenure=int(row['Subscription Length']),
                              calls=int(row['Frequency of use']), sms=int(row['Frequency of SMS']),
                              seconds=int(row['Seconds of Use']), failures=int(row['Call Failure'])))
    payload = json.dumps(dict(**summary, found=ranks.found.tolist(), customers=customers), allow_nan=False)
    (ROOT / 'preview.html').write_text(template.replace('__REPORT__', payload), encoding='utf8')
    k = len(test) // 5
    row = ranks.iloc[k-1]
    print(name, metrics)
    print(row)
    fig, ax = plt.subplots(figsize=(10, 5.2), facecolor='#faf5ef')
    fig.subplots_adjust(left=.105, right=.95, bottom=.16, top=.77)
    ax.set_facecolor('#faf5ef')
    x = ranks.reviewed / len(test)
    ax.plot([0, 1], [0, 1], '--', color='#947966', label='Random selection')
    ax.plot([0, *x], [0, *ranks.recall], color='#761431', lw=2.6, label=name)
    ax.vlines(k/len(test), 0, row.recall, linestyles='dotted', colors='#b07943')
    ax.scatter([k/len(test)], [row.recall], s=70, color='#b07943', zorder=5)
    ax.annotate(f'{row.recall:.1%} of churners in the top fifth', (k/len(test), row.recall),
                xytext=(.34,.72), textcoords='data', color='#761431', weight='bold',
                arrowprops={'arrowstyle':'->', 'color':'#b07943'})
    ax.set(xlim=(0,1), ylim=(0,1.02), xlabel='Share of customers shortlisted',
           ylabel='Share of actual churners identified')
    for axis in [ax.xaxis, ax.yaxis]:
        axis.set_major_formatter(PercentFormatter(1))
    ax.spines[:].set_visible(False)
    ax.grid(axis='y', color='#e6d9cc')
    ax.set_axisbelow(True)
    ax.legend(frameon=False, loc='lower right')
    fig.text(.105,.90,'Who should the retention team call first?',fontsize=21,
             fontfamily='serif',color='#50102b')
    fig.text(.105,.83,f'UCI Iranian Churn   /   {len(test)} held-out records   /   {test.Churn.sum()} actual churners',color='#705957')
    fig.savefig(out / 'gains.png', dpi=160)
    plt.close(fig)


if __name__ == '__main__':
    run()
