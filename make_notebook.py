"""Create and execute the notebook in a clean Python process without a Jupyter server."""
import base64
import contextlib
import io
import nbformat
from pathlib import Path

nb = nbformat.v4.new_notebook()
md = nbformat.v4.new_markdown_cell
code = nbformat.v4.new_code_cell
nb.cells = [
md("# Customer Churn Prediction\n\nNur Azimah Zakaria · Python · UCI Iranian Churn\n\n## Findings\nA random forest finds 91 of 102 churners in a shortlist of 128 from 643 held-out records. This is a retrospective ranking exercise with real public data. Capacity defaults to an illustrative 20%."),
md("## Context and methods\nBehaviour aggregated over nine months predicts month-12 churn. Compare a scaled logistic regression and a random forest. Select on five grouped training folds using average precision. Keep exact predictor matches together, including in validation. Use one fixed held-out fold for final evaluation.\n\nExclude status, calculated customer value and age variables for the reasons documented in README.md. No dated cohorts or customer IDs are available to verify future performance."),
code("from churn import load_data, split_data, fit_models, evaluate, FEATURES\nimport numpy as np\nimport pandas as pd\nimport matplotlib.pyplot as plt\nfrom matplotlib.ticker import PercentFormatter\nplt.rcParams.update({'figure.figsize': (9, 4.5), 'axes.spines.top': False, 'axes.spines.right': False})\ndata = load_data()"),
md("## Data checks\nSource is [Iranian Churn (2020), UCI](https://doi.org/10.24432/C5JW3Z), shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The CSV hash verifies the included original file. Whitespace in names is normalised on loading."),
code("print(f'{len(data):,} records; {data.Churn.sum()} churners ({data.Churn.mean():.1%})')\nprint(f'{data.duplicated().sum()} exact repeated rows; {data.isna().sum().sum()} missing cells')\nprint(data.head(3).to_string(index=False))"),
md("### Group the split before fitting\nIdentical model inputs cannot cross a fold boundary. Repeated rows are retained because distinct customer identities are unavailable."),
code("train, test, groups = split_data(data)\nassert train[FEATURES].merge(test[FEATURES], how='inner').empty\nprint(pd.DataFrame({'rows': [len(train),len(test)], 'churn_rate': [train.Churn.mean(),test.Churn.mean()]}, index=['Train','Test']).to_string())"),
md("### Explore the training data\nOnly training records are used to describe complaint history before model evaluation. This chart shows association and cannot establish a causal effect."),
code("complaints = train.groupby('Complains').Churn.agg(['mean','count'])\nprint(complaints.to_string())\nfig, ax = plt.subplots()\nax.bar(['No complaint','Complaint'],complaints['mean'],color=['#bb8e62','#761431'])\nax.yaxis.set_major_formatter(PercentFormatter(1))\nax.set(ylim=(0,1),title='Training sample churn rate by complaint history',ylabel='Share that later churned')\nfor i,r in enumerate(complaints.itertuples()):\n    ax.text(i,r.mean+.025,f'{r.mean:.1%} · n={r.count}',ha='center')\nfig.tight_layout()\nshow_figure(fig)"),
md("## Compare models\nAP summarises ranking precision across recall levels. It is useful for an imbalanced outcome. Candidate parameters are fixed and the test set is excluded from model selection."),
code("winner, model, cv = fit_models(train,groups)\nprint(cv.agg(['mean','std']).round(4).to_string())\nprint('Selected model:',winner)"),
md("## Held-out results\nThe final test set has 643 records. Its churn prevalence provides the random-ranking AP reference. At 20% outreach, round down to 128 customers."),
code("metrics, capacity = evaluate(model,test)\nprint(pd.Series(metrics).round(4).to_string())\nk = len(test)//5\nrow = capacity.iloc[k-1]\nprint(f'Contact {k}: {int(row.found)} churners found, {k-int(row.found)} false positives, {int(test.Churn.sum()-row.found)} missed')\nprint(f'Recall {row.recall:.1%}; precision {row.precision:.1%}; lift {row.lift:.2f}x')"),
code("fig,ax = plt.subplots()\nax.plot([0,*list(capacity.reviewed/len(test))],[0,*list(capacity.recall)],color='#761431',lw=2.5,label=winner)\nax.plot([0,1],[0,1],'--',color='#b08761',label='Random selection, expected')\nax.scatter([k/len(test)],[row.recall],color='#b08761',s=65,zorder=5)\nax.set(xlim=(0,1),ylim=(0,1.02),xlabel='Share of test customers contacted',ylabel='Share of observed churners found',title='How many churners can the team identify?')\nax.xaxis.set_major_formatter(PercentFormatter(1))\nax.yaxis.set_major_formatter(PercentFormatter(1))\nax.legend(loc='lower right',frameon=False)\nfig.tight_layout()\nshow_figure(fig)"),
md("## Interpretation and next steps\nThe shortlist has 71.1% precision and finds 89.2% of observed churners. Random selection would find approximately 20 in the same number of calls. Calls are not customers saved.\n\nThe figures describe one grouped historical test split. They do not demonstrate future generalisation or offer effectiveness. Validate feature timing, use a future cohort, calibrate probabilities if required, then run a randomised retention pilot. Exploring the slider does not independently validate an optimal outreach threshold.\n\nAI tools assisted implementation and presentation. Study each modelling choice before discussing the work in an interview.")
]
nb.metadata = {'kernelspec': {'display_name':'Python 3','language':'python','name':'python3'}, 'language_info':{'name':'python','version':'3.12'}}
scope = {}
for index, cell in enumerate(nb.cells):
    if cell.cell_type != 'code':
        continue
    outputs = []
    stream = io.StringIO()
    def show_figure(fig):
        image = io.BytesIO()
        fig.savefig(image, format='png', dpi=140, bbox_inches='tight')
        outputs.append(nbformat.v4.new_output('display_data', data={'image/png':base64.b64encode(image.getvalue()).decode(),'text/plain':'Matplotlib figure'}))
        plt = scope['plt']
        plt.close(fig)
    scope['show_figure'] = show_figure
    with contextlib.redirect_stdout(stream):
        exec(compile(cell.source, f'notebook-cell-{index}', 'exec'), scope)
    if stream.getvalue():
        outputs.insert(0,nbformat.v4.new_output('stream',name='stdout',text=stream.getvalue()))
    cell.outputs = outputs
    cell.execution_count = sum(c.cell_type=='code' for c in nb.cells[:index+1])
nbformat.validate(nb)
nbformat.write(nb, 'Customer_Churn_Analysis.ipynb')
print('Executed all',sum(c.cell_type=='code' for c in nb.cells),'notebook cells')
