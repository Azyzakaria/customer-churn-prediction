const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {curves,atCapacity}=require('./review-metrics.js');
const html=fs.readFileSync(path.join(__dirname,'preview.html'),'utf8');
const data=JSON.parse(html.match(/const DATA=(.*?);<\/script>/s)[1]);
const result=curves(data.customers);
assert.ok(Math.abs(result.ap-data.metrics.average_precision)<1e-12,'AP must match saved sklearn output');
assert.ok(Math.abs(result.auc-data.metrics.roc_auc)<1e-12,'ROC-AUC must match saved sklearn output');
const reference=fs.readFileSync(path.join(__dirname,'results/capacity.csv'),'utf8').trim().split(/\r?\n/);
const names=reference.shift().split(',');
for(let capacity=1;capacity<=100;capacity++){
  const s=atCapacity(data.customers,capacity),r=Object.fromEntries(reference[s.k-1].split(',').map((v,i)=>[names[i],+v]));
  assert.equal(s.tp,r.found);assert.ok(Math.abs(s.recall-r.recall)<1e-12);
  assert.ok(Math.abs(s.precision-r.precision)<1e-12);assert.ok(Math.abs(s.lift-r.lift)<1e-12);
  assert.equal(s.tp+s.fp+s.fn+s.tn,s.n);
}
assert.deepEqual([atCapacity(data.customers,20).k,atCapacity(data.customers,20).tp,atCapacity(data.customers,20).fp,atCapacity(data.customers,20).fn],[128,91,37,11]);
// Tied scores must enter the curve together and ignore arbitrary label ordering.
const tied=[{score:.8,churn:1},{score:.8,churn:0},{score:.2,churn:1}];
assert.deepEqual(curves(tied),curves([tied[1],tied[0],tied[2]]));
assert.equal(curves(tied).points.length,3);
assert.ok(Math.abs(curves(tied).ap-(.25+1/3))<1e-12);
for(const rows of [[],[{score:.5,churn:0}], [{score:.5,churn:1}]]){
 const r=atCapacity(rows,1);assert.equal(r.precision,null);assert.equal(r.lift,null);
 assert.equal(curves(rows).auc,null);
}
assert.equal(curves([{score:.5,churn:0}]).ap,null);
for(const [name,values] of Object.entries(data.cv_folds))assert.ok(Math.abs(values.reduce((a,b)=>a+b,0)/values.length-data.cv[name])<1e-12);
console.log('PASS: AP/AUC match sklearn; all 100 capacities match Python; tied scores, undefined metrics and CV means verified.');
