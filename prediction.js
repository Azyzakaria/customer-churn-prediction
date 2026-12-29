/* The Python-trained forest is evaluated locally. Input numbers use sklearn's float32 conversion. */
function predictForest(model, values){
 const x=model.features.map(name=>Math.fround(values[name]))
 return model.trees.reduce((total,t)=>{
  let node=0
  while(t.left[node]!==-1)node=x[t.feature[node]]<=t.threshold[node]?t.left[node]:t.right[node]
  return total+t.value[node]
 },0)/model.trees.length
}
// Tree-path decomposition. Each split's change is assigned to its splitting feature.
// Averaging tree roots and path changes reconstructs the forest output exactly.
function explainForest(model, values){
 const x=model.features.map(name=>Math.fround(values[name]))
 const contributions=model.features.map(()=>0)
 let baseline=0,score=0
 for(const t of model.trees){
  let node=0
  baseline+=t.value[0]
  while(t.left[node]!==-1){
   const feature=t.feature[node]
   const child=x[feature]<=t.threshold[node]?t.left[node]:t.right[node]
   contributions[feature]+=t.value[child]-t.value[node]
   node=child
  }
  score+=t.value[node]
 }
 const n=model.trees.length
 return {baseline:baseline/n,score:score/n,contributions:contributions.map(v=>v/n)}
}
if(typeof module!=='undefined')module.exports={predictForest,explainForest}
if(typeof document!=='undefined'){
 const el=id=>document.getElementById(id),form=el('predict-form'),fields=el('predict-fields')
 const labels={'Call Failure':'Call failures','Complains':'Complaint history','Subscription Length':'Subscription length (months)','Charge Amount':'Charge amount category','Seconds of Use':'Call usage (seconds)','Frequency of use':'Number of calls','Frequency of SMS':'Text messages','Distinct Called Numbers':'Distinct numbers called','Tariff Plan':'Tariff plan'}
 let forest,current=null,saved=null
 const inputs=()=>Object.fromEntries(forest.features.map((name,i)=>[name,Number(el('feature-'+i).value)]))
 const same=(a,b)=>forest.features.every(f=>a[f]===b[f])
 function comparison(){
  el('save-scenario').textContent=saved?'Clear saved scenario':'Save for comparison'
  if(!saved||!current){el('score-compare').textContent='';return}
  const difference=(current.score-saved.score)*100
  el('score-compare').textContent='Saved score '+(saved.score*100).toFixed(1)+' / 100 · '+(Math.abs(difference)<.05?'same score':Math.abs(difference).toFixed(1)+' score points '+(difference>0?'higher':'lower'))+'.'
 }
 function clearScore(){
  current=null;el('save-scenario').disabled=true;el('pred-heading').textContent='Details changed'
  el('score-value').innerHTML='—<span> / 100</span>';el('score-fill').style.width='0%'
  el('score-note').textContent='Calculate risk to score these details.'
  el('score-context').textContent='';el('score-compare').textContent=''
  el('explanation').hidden=true;el('why-summary').textContent=''
 }
 function load(values){
  forest.features.forEach((f,i)=>el('feature-'+i).value=values[f])
  clearScore();el('predict-form').querySelector('.primary').disabled=false
 }
 function calculate(){
  if(!form.reportValidity())return
  const values=inputs()
  for(const f of forest.features){
   const [low,high]=forest.bounds[f]
   if(!Number.isInteger(values[f])||values[f]<low||values[f]>high){el('score-note').textContent='Check input limits for '+labels[f]+'.';return}
  }
  const score=predictForest(forest,values)
  current={score,values}
  const rounded=(score*100).toFixed(1)
  el('score-value').innerHTML=rounded+'<span> / 100</span>'
  el('score-fill').style.width=rounded+'%'
  el('pred-heading').textContent='Experimental churn risk score'
  el('score-note').textContent='Average output of 250 trees trained on 2,507 historical records. This is a ranking signal, not a calibrated probability.'
  const less=DATA.customers.filter(r=>r.score<score).length,equal=DATA.customers.filter(r=>Math.abs(r.score-score)<1e-12).length
  const rankText=(100*less/DATA.customers.length).toFixed(1)
  el('score-context').textContent='Higher than '+rankText+'% of the 643 test-record scores'+(equal?' · '+equal+' tied at this score':'')+'. Cohort filters and outreach capacity do not change this prediction.'
  el('save-scenario').disabled=false;comparison();explain(values)
 }
 function explain(values){
  const result=explainForest(forest,values)
  const contributions=result.contributions.map((value,i)=>({name:forest.features[i],value,index:i}))
   .sort((a,b)=>Math.abs(b.value)-Math.abs(a.value))
  const format=n=>(Math.abs(n*100)<.05&&Math.abs(n)>1e-12?(n>0?'+':'−')+'<0.1':(n>0?'+':n<0?'−':'')+(Math.abs(n)*100).toFixed(1))
  const valueText=name=>name==='Complains'?(values[name]?'Complaint':'No complaint'):
   name==='Tariff Plan'?(values[name]===1?'Pay as you go':'Contractual'):
   values[name].toLocaleString('en-US')+(name==='Subscription Length'?' months':name==='Seconds of Use'?' seconds':'')
  const description=f=>labels[f.name]+' ('+valueText(f.name)+')'
  const largestUp=contributions.find(f=>f.value>1e-12),largestDown=contributions.find(f=>f.value< -1e-12)
  const direction=result.score>result.baseline?'above':result.score<result.baseline?'below':'equal to'
  const short='This score is '+direction+' the model baseline of '+(100*result.baseline).toFixed(1)+' / 100.'
  const reasons=[]
  if(largestUp)reasons.push(description(largestUp)+' contributes the largest upward change ('+format(largestUp.value)+' points).')
  if(largestDown)reasons.push(description(largestDown)+' contributes the largest downward change ('+format(largestDown.value)+' points).')
  el('why-summary').textContent=short+' '+reasons.join(' ')
  el('explanation-intro').textContent='For this customer, the model starts at its baseline, then the nine inputs contribute the changes below. Factors are ordered by the size of their contribution.'
  const net=result.contributions.reduce((a,b)=>a+b,0)
  el('score-equation').innerHTML='<div>Model baseline<b>'+(100*result.baseline).toFixed(1)+'</b></div><span>+</span><div>Net input contributions<b>'+format(net)+'</b></div><span>=</span><div>Customer score<b>'+(100*result.score).toFixed(1)+'</b></div>'
  const max=Math.max(.001,...contributions.map(f=>Math.abs(f.value)))
  const row=f=>{
   const increasing=f.value>1e-12,decreasing=f.value< -1e-12,kind=increasing?'up':decreasing?'down':'neutral'
   const bar=50*Math.abs(f.value)/max,offset=increasing?50:50-bar
   return '<div class="factor-row '+kind+'" role="listitem"><div class="factor-name">'+labels[f.name]+'<small>'+valueText(f.name)+'</small></div><div class="factor-track" aria-hidden="true"><i style="left:'+offset+'%;width:'+bar+'%"></i></div><div class="factor-impact"><b>'+format(f.value)+'</b><small>'+(increasing?'↑ Raises score':decreasing?'↓ Lowers score':'No net change')+'</small></div></div>'
  }
  el('top-factors').innerHTML=contributions.slice(0,4).map(row).join('')
  el('other-factors').innerHTML=contributions.slice(4).map(row).join('')
  el('other-factors-toggle').open=false
  el('explanation').hidden=false
 }
 form.onsubmit=e=>{e.preventDefault();calculate()}
 form.oninput=()=>{if(current&&!same(current.values,inputs()))clearScore()}
 el('save-scenario').onclick=()=>{
  if(saved)saved=null
  else if(current)saved={score:current.score,values:{...current.values}}
  comparison()
 }
 el('form-reset').onclick=()=>{saved=null;el('example').value=-1;load(forest.defaults);comparison()}
 el('example').onchange=()=>{if(+el('example').value>=0)load(forest.samples[+el('example').value].values)}
 fetch('forest.json').then(r=>{if(!r.ok)throw Error('Unavailable model');return r.json()}).then(model=>{
  forest=model
  el('feature-inputs').innerHTML=forest.features.map((name,i)=>{
   const [low,high]=forest.bounds[name],id='feature-'+i
   const options=name==='Complains'?[[0,'No complaint'],[1,'Complaint']]:name==='Tariff Plan'?[[1,'Pay as you go'],[2,'Contractual']]:null
   const input=options?'<select id="'+id+'" required>'+options.map(([v,t])=>'<option value="'+v+'">'+t+'</option>').join('')+'</select>':'<input id="'+id+'" type="number" step="1" min="'+low+'" max="'+high+'" required inputmode="numeric">'
   return '<label for="'+id+'">'+labels[name]+input+'<small>Training range '+low.toLocaleString()+'–'+high.toLocaleString()+'</small></label>'
  }).join('')
  el('example').innerHTML='<option value="-1">Load an example</option>'+forest.samples.map((s,i)=>'<option value="'+i+'">'+s.label+' · training record</option>').join('')
  fields.disabled=false;load(forest.defaults);el('pred-heading').textContent='Ready to explore?'
  el('score-note').textContent='Start with the training medians or load a sample, then calculate risk.'
 }).catch(()=>{el('score-note').textContent='The fitted model could not be loaded. Open this preview through the local HTTP server and reload.'})
}
