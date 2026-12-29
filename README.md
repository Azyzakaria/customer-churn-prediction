# Customer Churn Prediction

A Python case study by Nur Azimah Zakaria. The question is which customers a retention team should contact when outreach capacity is limited.

**[Try the live dashboard and prediction form](https://azyy.my/churn)** · [Read the executed Python notebook](Customer_Churn_Analysis.ipynb)

The local dashboard is [preview.html](preview.html). Move the capacity slider to compare a random forest shortlist with random selection. Filter by tariff plan and complaint history, inspect the risk distribution and outreach outcomes, then search, sort, expand or export the customer breakdown. The preview contains precomputed test results and works without a Python server.

![Cumulative gains on the held-out sample](results/gains.png)

At a 20% capacity setting, the model shortlists 128 of 643 held-out records. It identifies 91 of the 102 observed churners, with 37 false positives and 11 missed churners. This is 89.2% recall and 71.1% shortlist precision. Random selection would find about 20 churners on average.

## Reproduce the analysis

Use Python 3.12 in a virtual environment.

```powershell
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe run.py
.venv\Scripts\python.exe -m unittest -v
```

Open Customer_Churn_Analysis.ipynb in Jupyter or VS Code for the executed walkthrough. Install jupyterlab separately if needed. Run the notebook from this project directory. Its cells use churn.py and the included CSV.

## Data and attribution

Source is [Iranian Churn (2020), UCI Machine Learning Repository](https://doi.org/10.24432/C5JW3Z). The original CSV is included under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The file contains 3,150 real telecom records and 495 positive outcomes. UCI documents predictors aggregated over nine months and churn labels at month 12, with a three-month planning gap. The code normalises whitespace in column names and leaves the original CSV unchanged.

## Modelling decisions

- Keep identical predictor profiles in the same fold, including during validation. The raw CSV has 300 fully duplicated rows. Preserve those rows because no customer IDs establish whether they are distinct customers.
- Hold out one of five stratified group folds. The training set has 2,507 records and the test set has 643.
- Compare logistic regression with a random forest using five grouped training folds and average precision. Fit scaling inside the logistic regression pipeline.
- Fix candidate settings before looking at test performance. Select the winner using training validation only.
- Exclude Status because inactive account status could be unavailable or unhelpfully close to the outcome when scoring active customers. Exclude Customer Value because its formula is unspecified. Exclude Age and Age Group to focus this prototype on service and behavioural signals.
- Use the nine declared FEATURES in churn.py. Tariff Plan is a binary feature. Charge Amount is treated as ordinal in this first comparison.
- Sort by score and break ties deterministically, independently of labels. The capacity slider rounds down to whole customers.
- Random selection is an expected reference, not a separately fitted model. Its expected precision equals the held-out churn rate.
- Overlapping grouped cross-validation folds share training data. Their variation is not a confidence interval for future performance.

Validation mean average precision is 0.756 for logistic regression and 0.885 for random forest. The selected random forest achieves test AP 0.863 and ROC-AUC 0.971. AP is not accuracy or precision at a fixed cutoff.

## Limits and next steps

This is a retrospective research dataset from one telecom context. Duplicate groups prevent one form of leakage, but missing IDs and dates limit what can be verified. No chronological future cohort test was possible. Similar records can remain in separate groups, even when exact matches cannot.

Complaint history is strongly associated with churn. Timing and operational availability need confirmation before deployment. Scores are ranking signals and have not been probability calibrated. The project does not estimate retention response, profit, causal effects, or customers saved.

The outreach capacity of 20% is an illustrative business assumption. It was not optimised using the test labels. Interacting with the held-out curve is exploratory and should not be used to claim an independently validated optimal threshold. A next iteration would use a fresh time-based test and a randomised retention pilot.

## Files

- Customer_Churn_Analysis.ipynb contains the executed explanation and charts.
- churn.py contains loading, grouping, models and evaluation.
- run.py regenerates metrics, capacity data, the chart and preview.
- report-template.html is the editable preview template.
- results/ contains the observed outputs.
- test_churn.py checks split integrity and ranking calculations.

AI tools assisted with code and presentation. Review the notebook and code before representing the project in an interview. No employer files or credentials are included.



The preview serves retrospective scores from the held-out set. Its record IDs use original CSV row numbers. Cohort filters recompute the outreach shortlist within that cohort. The segment chart keeps both segment options visible under the other cohort filter. Table-only filters leave charts unchanged. Static AP and ROC-AUC notes refer to the full original test set.

## Interactive customer prediction

Choose Try prediction in the dashboard header. The form uses all nine training features, including complaint history and tariff plan. Numeric bounds show the observed training ranges. Examples are training-record scenarios and are labelled accordingly.

The fitted 250-tree random forest is exported to forest.json by run.py. prediction.js traverses those trees locally and converts inputs to float32, matching scikit-learn prediction. All 643 exported test inputs were checked against Python with zero numeric difference. results/prediction-checks.json contains the verification inputs and expected outputs.

Scores are reported on a 0–100 scale with no claimed calibration. The percentile comparison uses the full held-out cohort regardless of dashboard filters. Saving a scenario allows comparison of two model outputs. Editing details clears stale output. Inputs are processed in memory in the browser and do not append to the dataset.

For the local dashboard, run the following command and open the URL it prints.

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/preview.html. The HTTP server lets the browser load forest.json.

## Why a customer gets a score

prediction.js implements a tree-path decomposition using the exported forest. The average root-node score is the common baseline. At each split traversed by a customer, the child prediction minus the parent prediction is assigned to that split's feature. Repeated splits accumulate. Tree contributions are averaged over the 250 trees.

Baseline plus the nine feature contributions reconstructs the model output before rounding. The display orders contributions by absolute size, shows the four largest and lets the reader expand the other five. Input edits clear the previous explanation.

This follows the additive path approach described by [treeinterpreter](https://github.com/andosa/treeinterpreter). It is not SHAP, a causal analysis or a global importance measure. Correlation and tree split order influence the allocation. The baseline is the average bootstrap tree root score, not the prediction at median inputs or the test churn rate. Contributions are score points on the 0–100 display scale. Rounding can create small apparent differences in the displayed equation.

Run node test_explanations.cjs to verify path decomposition against a hand-calculated tree and all 643 Python test scores. This check uses Node.js built-in modules only.


## Model evaluation and dashboard insights

The dashboard separates original model evaluation from exploratory outreach planning. It shows fixed held-out AP, ROC-AUC and prevalence; a five-fold validation comparison; switchable precision–recall and ROC curves; and cohort-aware capacity comparisons and insights. Limitations pair each constraint with a proposed validation step. These presentation changes reuse the fitted forest and saved test scores. They are not evidence of retraining or improved model performance.

`review-metrics.js` groups tied scores at the same curve threshold and preserves the saved independent tie order for fixed-capacity outreach. `model-review.js` renders the evidence and updates insights with the cohort and capacity. `run.py` includes saved fold scores in regenerated dashboard payloads. Run `node test_review.cjs` to compare the browser calculations against the saved scikit-learn metrics and every Python capacity result, including tests for tied scores and undefined metrics.

The same evaluation and decision-review features are included in the repository preview and the live portfolio dashboard.
