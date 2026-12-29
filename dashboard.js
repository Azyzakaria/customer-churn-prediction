const $=id=>document.getElementById(id),pct=n=>Number.isFinite(n)?(100*n).toFixed(1)+'%':'—',num=n=>n.toLocaleString('en-US'),plan=r=>r.plan===1?'Pay as you go':'Contractual',riskband=r=>Math.min(4,Math.floor(r.score*5))
let cohort=[],listed=[],chosen=new Set(),page=0,sort='score',direction=-1
const size=8,colors=['#ddbcaa','#c98b82','#b85b70','#92354f','#65132e']
function resetTable(){page=0;$('band').value=-1;$('view').value='all';$('query').value=''}
function draw(){
 cohort=DATA.customers.filter(r=>['plan','complaints'].every(k=>+$ (k).value<0||r[k]===+$(k).value))
 const n=cohort.length,positive=cohort.reduce((s,r)=>s+r.churn,0),k=Math.floor(n*+$('cap').value/100)
 chosen=new Set(cohort.slice(0,k).map(r=>r.id))
 const tp=cohort.slice(0,k).reduce((s,r)=>s+r.churn,0),fp=k-tp,fn=positive-tp,tn=n-k-fn
 $('caplabel').textContent=$('cap').value+'%'
 const metrics=[['Customers shortlisted',num(k),num(n)+' records in this cohort'],['Churners identified',tp+' / '+positive,pct(tp/positive)+' recall · actual churners found'],['Shortlist precision',pct(tp/k),fp+' shortlisted customers actually stayed'],['Lift over random',positive&&k?(tp/k/(positive/n)).toFixed(2)+'×':'—','Random expected · '+(n?(k*positive/n).toFixed(1):'0')+' churners']]
 $('kpis').innerHTML=metrics.map(([l,v,d])=>'<article>'+l+'<b>'+v+'</b><p>'+d+'</p></article>').join('')
 $('matrix').innerHTML=[['Churners identified',tp,'found'],['False alarms',fp,'false'],['Missed churners',fn,'missed'],['Not shortlisted · stayed',tn,'stayed']].map(([l,v,key])=>'<button data-view="'+key+'" aria-pressed="'+($('view').value===key)+'">'+l+'<b>'+v+'</b></button>').join('')
 $('finding').innerHTML='<b>Outreach scenario</b> '+(n&&positive?'Contacting '+k+' of '+n+' customers identifies '+tp+' of '+positive+' observed churners ('+pct(tp/positive)+'). '+fn+' are missed. '+fp+' calls go to customers who stayed.':'No observed churners in this cohort. Recall and lift are unavailable.')+' This is a retrospective test, not an estimate of customers saved.'
 gains(positive,k)
 const bands=Array.from({length:5},(_,i)=>cohort.filter(r=>riskband(r)===i).length),max=Math.max(1,...bands)
 $('risk').innerHTML=bands.map((v,i)=>'<button data-band="'+i+'" aria-pressed="'+(+$('band').value===i)+'" title="'+v+' records with risk score '+20*i+'–'+20*(i+1)+'"><b>'+v+'</b><i style="height:'+v/max*115+'px;background:'+colors[i]+'"></i><span>'+20*i+'–'+20*(i+1)+'</span></button>').join('')
 const dim=$('segment').value,other=dim==='plan'?'complaints':'plan'
 const pool=DATA.customers.filter(r=>+$(other).value<0||r[other]===+$(other).value)
 $('segments').innerHTML=(dim==='plan'?[1,2]:[0,1]).map(v=>{
 const group=pool.filter(r=>r[dim]===v),left=group.reduce((s,r)=>s+r.churn,0),label=dim==='plan'?plan({plan:v}):v?'Complaint':'No complaint',rate=group.length?left/group.length:0
 return '<button data-segment="'+dim+'" data-value="'+v+'" aria-pressed="'+(+$(dim).value===v)+'">'+label+'<b>'+pct(group.length?rate:NaN)+'</b><i style="width:'+rate*100+'%"></i><small>'+left+' churners / '+group.length+' records</small></button>'
 }).join('')
 page=0;table()
}
function gains(P,k){
 const N=cohort.length,X=v=>55+465*v,Y=v=>246-215*v
 let grid='',path='M55 246',sum=0,points=''
 for(let i=0;i<=4;i++){let v=i/4;grid+='<path d="M55 '+Y(v)+'H520" stroke="#e9dfd4"/><text x="46" y="'+(Y(v)+4)+'" text-anchor="end">'+25*i+'%</text><text x="'+X(v)+'" y="271" text-anchor="middle">'+25*i+'%</text>'}
 cohort.forEach((r,i)=>{sum+=r.churn;if(P)path+='L'+X((i+1)/N)+' '+Y(sum/P)})
 for(let capacity of [5,10,20,30,40,50,60,70,80,90,100]){
 let n=Math.floor(N*capacity/100),found=cohort.slice(0,n).reduce((s,r)=>s+r.churn,0),x=X(N?n/N:0),y=Y(P?found/P:0)
 points+='<circle role="button" tabindex="0" data-cap="'+capacity+'" aria-label="Contact '+capacity+' percent, find '+pct(found/P)+' of churners" cx="'+x+'" cy="'+y+'" r="6" fill="#761431" stroke="#fffdf9" stroke-width="2"><title>'+capacity+'% capacity · '+found+' / '+P+' churners</title></circle>'
 }
 const found=cohort.slice(0,k).reduce((s,r)=>s+r.churn,0),x=X(N?k/N:0),y=Y(P?found/P:0)
 $('gains').innerHTML='<svg viewBox="0 0 560 300" role="group" aria-label="Cumulative churn captured, click a point to set outreach capacity">'+grid+'<path d="M55 246L520 31" fill="none" stroke="#ac8a68" stroke-dasharray="6 5" stroke-width="2"/><path d="'+path+'" fill="none" stroke="#761431" stroke-width="3"/>'+points+'<path d="M55 '+y+'H'+x+'V246" fill="none" stroke="#ba8d53" stroke-dasharray="3 4"/><circle cx="'+x+'" cy="'+y+'" r="7" fill="#ba8d53" stroke="white" stroke-width="2" pointer-events="none"/><text x="55" y="16">Observed churners captured</text><text x="285" y="294" text-anchor="middle">Share of customers contacted</text></svg>'
}
function table(){
 const view=$('view').value,b=+$('band').value,q=$('query').value.trim().toUpperCase()
 listed=cohort.filter(r=>{
 const picked=chosen.has(r.id)
 return (b<0||riskband(r)===b)&&r.id.includes(q)&&({all:true,selected:picked,missed:!picked&&r.churn===1,false:picked&&r.churn===0,found:picked&&r.churn===1,stayed:!picked&&r.churn===0})[view]
 }).sort((a,b)=>direction*(a[sort]-b[sort])||a.rank-b.rank)
 const start=page*size
 $('rows').innerHTML=listed.slice(start,start+size).map(r=>'<tr><td><button data-id="'+r.id+'" aria-expanded="false">＋ '+r.id+'</button></td><td>'+ (r.score*100).toFixed(1)+'<span class="riskbar"><i style="width:'+r.score*100+'%"></i></span></td><td>'+plan(r)+'</td><td>'+(r.complaints?'Yes':'No')+'</td><td>'+r.tenure+' months</td><td><span class="badge '+(r.churn?'':'safe')+'">'+(r.churn?'Churned':'Stayed')+'</span></td><td>'+(chosen.has(r.id)?'Shortlisted':'Not shortlisted')+'</td></tr><tr hidden><td colspan="7"><div class="detail"><span>Global model rank<b>'+r.rank+' / 643</b></span><span>Calls<b>'+num(r.calls)+'</b></span><span>Usage seconds<b>'+num(r.seconds)+'</b></span><span>Text messages<b>'+num(r.sms)+'</b></span><span>Call failures<b>'+r.failures+'</b></span><span>Score interpretation<b>Relative risk, uncalibrated</b></span></div></td></tr>').join('')||'<tr><td colspan="7">No records match this selection.</td></tr>'
 $('range').textContent=listed.length?(start+1)+'–'+Math.min(start+size,listed.length)+' of '+listed.length+' records':'0 matching records'
 $('prev').disabled=!page;$('next').disabled=start+size>=listed.length
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view))
 document.querySelectorAll('[data-band]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.band===b))
}
$('modelnote').textContent='Random forest selected using grouped five-fold validation. Mean average precision '+DATA.cv['Random forest'].toFixed(3)+' versus '+DATA.cv['Logistic regression'].toFixed(3)+' for logistic regression. Full test AP '+DATA.metrics.average_precision.toFixed(3)+', ROC-AUC '+DATA.metrics.roc_auc.toFixed(3)+'. AP measures ranking performance, not accuracy. Filters change the cohort view, not this original evaluation.'
for(let id of ['plan','complaints'])$(id).onchange=()=>{resetTable();draw()}
$('segment').onchange=draw
$('cap').oninput=draw
for(let id of ['view','band'])$(id).onchange=()=>{page=0;table()}
$('query').oninput=()=>{page=0;table()}
$('clear').onclick=()=>{resetTable();table()}
$('reset').onclick=()=>{['plan','complaints'].forEach(id=>$(id).value=-1);$('cap').value=20;$('segment').value='complaints';sort='score';direction=-1;resetTable();draw()}
$('prev').onclick=()=>{page--;table()};$('next').onclick=()=>{page++;table()}
document.querySelector('main').onclick=e=>{
 const el=e.target.closest('button,[data-cap]');if(!el)return
 const d=el.dataset
 if(d.cap){$('cap').value=d.cap;draw()}
 if(d.view){$('view').value=$('view').value===d.view?'all':d.view;page=0;table()}
 if(d.band){$('band').value=+$('band').value===+d.band?-1:d.band;page=0;table()}
 if(d.segment){$(d.segment).value=+$(d.segment).value===+d.value?-1:d.value;resetTable();draw()}
 if(d.sort){direction=sort===d.sort?-direction:-1;sort=d.sort;page=0;table()}
 if(d.id){let row=el.closest('tr').nextElementSibling;row.hidden=!row.hidden;el.setAttribute('aria-expanded',!row.hidden)}
}
$('gains').onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.dataset.cap){e.preventDefault();$('cap').value=e.target.dataset.cap;draw()}}
$('export').onclick=()=>{
 const csv=[['Record','Risk score','Actual churn','Shortlisted','Tariff plan','Complaint','Tenure months','Calls','SMS','Call failures'],...listed.map(r=>[r.id,r.score.toFixed(6),r.churn,chosen.has(r.id)?1:0,plan(r),r.complaints,r.tenure,r.calls,r.sms,r.failures])].map(r=>r.join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='churn-test-selection.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
draw()
