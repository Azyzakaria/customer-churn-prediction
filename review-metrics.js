/* Ranking evidence: thresholds group tied scores; capacity preserves saved tie order. */
const ChurnReviewMetrics = (() => {
  function atCapacity(rows, capacity) {
    const n=rows.length, positives=rows.reduce((s,r)=>s+r.churn,0);
    const k=Math.floor(n*capacity/100), tp=rows.slice(0,k).reduce((s,r)=>s+r.churn,0);
    const precision=k?tp/k:null, recall=positives?tp/positives:null;
    return {n,positives,k,tp,fp:k-tp,fn:positives-tp,tn:n-k-positives+tp,
      precision,recall,random:n?k*positives/n:0,lift:positives&&k?precision/(positives/n):null};
  }
  function curves(rows) {
    const ranked=[...rows].sort((a,b)=>b.score-a.score), n=ranked.length;
    const positives=ranked.reduce((s,r)=>s+r.churn,0), negatives=n-positives;
    const points=[{recall:0,precision:1,fpr:0,tp:0,fp:0}], result={points,ap:null,auc:null};
    let tp=0,fp=0,ap=0,auc=0,lastRecall=0,lastFpr=0;
    for(let i=0;i<n;){
      const score=ranked[i].score;
      do {tp+=ranked[i].churn;fp+=1-ranked[i].churn;i++;}while(i<n&&ranked[i].score===score);
      const recall=positives?tp/positives:0,precision=tp/(tp+fp),fpr=negatives?fp/negatives:0;
      ap+=(recall-lastRecall)*precision;
      auc+=(fpr-lastFpr)*(recall+lastRecall)/2;
      points.push({recall,precision,fpr,tp,fp,score});lastRecall=recall;lastFpr=fpr;
    }
    result.ap=positives?ap:null;result.auc=positives&&negatives?auc:null;
    return result;
  }
  return {atCapacity,curves};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ChurnReviewMetrics;
