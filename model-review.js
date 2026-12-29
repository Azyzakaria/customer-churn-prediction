/* Presentation uses saved model-selection evidence and the original held-out scores. */
function renderModelEvidence(){
  const m=DATA.metrics,baseline=m.prevalence;
  $('evidence-kpis').innerHTML=[
    ['Test average precision',m.average_precision.toFixed(3),'No-skill reference '+baseline.toFixed(3)+' · test churn prevalence'],
    ['Test ROC-AUC',m.roc_auc.toFixed(3),'Chance reference 0.500 · score separation'],
    ['Observed test churn',pct(baseline),m.churners+' churners / '+m.test_rows+' held-out records']
  ].map(([l,v,d])=>'<div><span>'+l+'</span><b>'+v+'</b><p>'+d+'</p></div>').join('');
  $('validation-bars').innerHTML=Object.entries(DATA.cv).map(([name,value])=>'<div class="validation-row"><span>'+name+(name===DATA.winner?' <small>SELECTED</small>':'')+'</span><b>'+value.toFixed(3)+'</b><i><em style="width:'+100*value+'%"></em></i></div>').join('')+'<p>AP scale: 0–1. Candidate settings were fixed before testing; selection used validation only.</p>';
  $('fold-results').innerHTML=DATA.cv_folds['Random forest'].map((_,i)=>'<tr><td>'+(i+1)+'</td><td>'+DATA.cv_folds['Logistic regression'][i].toFixed(3)+'</td><td>'+DATA.cv_folds['Random forest'][i].toFixed(3)+'</td></tr>').join('');
  renderEvaluationCurve();
}
function renderEvaluationCurve(){
  const roc=$('evaluation-view').value==='roc',result=ChurnReviewMetrics.curves(DATA.customers);
  const x=v=>53+435*v,y=v=>224-190*v,base=DATA.metrics.prevalence;
  let grid='';
  for(let i=0;i<=4;i++){
    const v=i/4;
    grid+='<path d="M53 '+y(v)+'H488" stroke="#e9dfd4"/><text x="43" y="'+(y(v)+4)+'" text-anchor="end">'+Math.round(100*v)+'%</text><text x="'+x(v)+'" y="244" text-anchor="middle">'+Math.round(100*v)+'%</text>';
  }
  let line='';
  result.points.forEach((p,i)=>{const X=x(roc?p.fpr:p.recall),Y=y(roc?p.recall:p.precision);line+=i?(roc?'L'+X+' '+Y:'V'+Y+'H'+X):'M'+X+' '+Y});
  const reference=roc?'M53 224L488 34':'M53 '+y(base)+'H488';
  const xLabel=roc?'False positive rate':'Recall · share of churners identified',yLabel=roc?'True positive rate / recall':'Precision · share of shortlist who churned';
  $('evaluation-chart').innerHTML='<svg viewBox="0 0 535 280" role="img" aria-label="'+(roc?'ROC curve; test ROC-AUC '+DATA.metrics.roc_auc.toFixed(3):'Precision–recall curve; test average precision '+DATA.metrics.average_precision.toFixed(3))+'">'+grid+'<path d="'+reference+'" stroke="#aa835c" stroke-width="2" stroke-dasharray="5 5" fill="none"/><path d="'+line+'" stroke="#761431" stroke-width="2.6" fill="none"/><text x="53" y="17">'+yLabel+'</text><text x="270" y="271" text-anchor="middle">'+xLabel+'</text></svg><div class="curve-legend"><span>━ Random forest</span><span>┄ '+(roc?'Chance ranking':'No-skill reference · '+pct(base))+'</span></div>';
  $('evaluation-caption').textContent=roc?'Full original test cohort. ROC-AUC 0.971 measures ranking separation, not accuracy. Read alongside precision–recall because only 15.9% of test records churned.':'Full original test cohort. AP 0.863 summarises precision across recall levels; it is not 86.3% accuracy. Tied scores enter together at each threshold. Outreach below instead selects a fixed number of records.';
}
function updateReview(){
  const capacity=+$('cap').value,s=ChurnReviewMetrics.atCapacity(cohort,capacity);
  const ratio=v=>v===null?'—':pct(v),extra=s.tp-s.random;
  const group=cohort.filter(r=>r.complaints===1),other=cohort.filter(r=>r.complaints===0);
  const rate=rows=>rows.length?rows.reduce((a,r)=>a+r.churn,0)/rows.length:null;
  const comparison=group.length&&other.length?'Complaint history is associated with '+pct(rate(group))+' observed churn ('+group.reduce((a,r)=>a+r.churn,0)+'/'+group.length+'), versus '+pct(rate(other))+' without complaints ('+other.reduce((a,r)=>a+r.churn,0)+'/'+other.length+').':'This cohort contains '+group.length+' records with complaints and '+other.length+' without. Clear the complaint filter to compare both groups.';
  const interpret=s.k&&s.positives?'The shortlist finds '+s.tp+' observed churners versus '+s.random.toFixed(1)+' expected from random outreach of the same size. That is '+(extra>=0?'+':'')+extra.toFixed(1)+' identified, on average, against that reference.':'This selection cannot support a precision-and-lift comparison. A shortlist or observed positive outcome may be absent.';
  const trade=s.k?'Of '+s.k+' contacts, '+s.fp+' are customers who stayed; '+s.fn+' observed churners remain outside the shortlist. Recall is '+ratio(s.recall)+' and precision is '+ratio(s.precision)+'.':'At this capacity, rounding down gives zero contacts. Increase capacity to inspect outreach outcomes.';
  $('decision-insights').innerHTML=[['What the ranking adds',interpret],['The outreach trade-off',trade],['What to investigate next',comparison+' Review complaint timing and service history before drawing a business conclusion.']].map(([h,p])=>'<article><h3>'+h+'</h3><p>'+p+'</p></article>').join('');
  const levels=[...new Set([10,20,30,capacity])].sort((a,b)=>a-b);
  $('capacity-comparison').innerHTML=levels.map(level=>{
    const r=ChurnReviewMetrics.atCapacity(cohort,level),active=level===capacity;
    return '<tr'+(active?' class="current-capacity"':'')+'><td><button data-cap="'+level+'" aria-pressed="'+active+'">'+level+'%'+(active?' · current':'')+'</button></td><td>'+r.k+' / '+r.n+'</td><td>'+r.tp+' / '+r.positives+'</td><td>'+ratio(r.precision)+'</td><td>'+ratio(r.recall)+'</td><td>'+r.random.toFixed(1)+'</td><td>'+(r.lift===null?'—':r.lift.toFixed(2)+'×')+'</td></tr>';
  }).join('');
}
$('evaluation-view').onchange=renderEvaluationCurve;
renderModelEvidence();
draw();
