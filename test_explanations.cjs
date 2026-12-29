const assert=require('node:assert/strict')
const fs=require('node:fs')
const {predictForest,explainForest}=require('./prediction.js')
const near=(a,b)=>assert(Math.abs(a-b)<1e-12, a+' != '+b)
// Two splits with explicit node scores, to check allocation and both branches.
const toy={features:['a','b'],trees:[{
 feature:[0,1,-2,-2,-2],threshold:[.5,.5,-2,-2,-2],
 left:[1,3,-1,-1,-1],right:[2,4,-1,-1,-1],
 value:[.4,.2,.8,.1,.3]
}]}
let r=explainForest(toy,{a:0,b:0})
near(r.baseline,.4);near(r.score,.1);near(r.contributions[0],-.2);near(r.contributions[1],-.1)
r=explainForest(toy,{a:1,b:0})
near(r.score,.8);near(r.contributions[0],.4);near(r.contributions[1],0)
const model=JSON.parse(fs.readFileSync(__dirname+'/forest.json','utf8'))
const checks=JSON.parse(fs.readFileSync(__dirname+'/results/prediction-checks.json','utf8'))
for(let i=0;i<checks.inputs.length;i++){
 const result=explainForest(model,checks.inputs[i])
 near(result.score,checks.scores[i])
 near(predictForest(model,checks.inputs[i]),checks.scores[i])
 near(result.baseline+result.contributions.reduce((a,b)=>a+b,0),checks.scores[i])
 assert.equal(result.contributions.length,model.features.length)
}
console.log('Hand-calculated paths and '+checks.inputs.length+' sklearn predictions verified.')
