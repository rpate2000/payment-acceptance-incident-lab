(() => {
 const $=id=>document.getElementById(id), d=window.INCIDENT;
 if(!d){$('reading').textContent='Data could not load. Refresh the page or open the case files.';return;}
 const num=n=>n.toLocaleString('en-IN',{maximumFractionDigits:2});
 const rate=n=>n===null?'—':(n*100).toFixed(1)+'%';
 const money=n=>'₹'+num(Math.round(n));
 const clock=n=>[9+Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');
 const [target,app,web]=d.cohorts;
 const who=['App saved card','App new card','Web saved card'];
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const table=(head,rows,name)=>'<div class="scroller" tabindex="0" aria-label="'+escape(name)+'"><table><thead><tr>'+head.map(s=>'<th scope="col">'+escape(s)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row">'+escape(r[0])+'</th>'+r.slice(1).map(v=>'<td>'+escape(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const base=d.groups.Baseline[target], incident=d.groups.Incident[target];
 $('failure').textContent=rate(incident.rate);
 $('baseline').textContent='Up from '+rate(base.rate)+' before the release';
 $('unapproved').textContent=num(incident.unapproved);
 $('value').textContent=money(incident.value);
 $('bridge').innerHTML=[
   [incident.fail,'First-pass failures','start'],
   [incident.recovered,'Later approved within 10m','return'],
   [incident.unapproved,'Still unapproved at 10m','end']
 ].map(([n,l,c])=>'<div class="'+c+'"><strong>'+num(n)+'</strong><span>'+l+'</span><i aria-hidden="true" style="--w:'+Math.round(100*n/incident.fail)+'%"></i></div>').join('');
 $('cohort-table').innerHTML=table(['Checkout path','Before','Incident','After'],d.cohorts.map((k,i)=>[who[i],...['Baseline','Incident','Recovery'].map(p=>{const a=d.groups[p][k];return rate(a.rate)+' · '+a.fail+'/'+a.n;})]),'Failure rates by path; failures over total intents');
 $('gap').textContent='+'+(100*d.gap).toFixed(1)+' pp';
 $('gate-title').textContent=d.windows.every(w=>w.pass)?'3 of 3 recovery windows passed':'Recovery threshold not met';
 $('gate-rule').textContent='Each 10-minute window: failure rate at or below '+rate(d.threshold)+', zero CFG_REJECT events on first attempt, and no duplicate approvals within the observed intent horizon.';
 $('gates').innerHTML=d.windows.map(w=>'<div class="gate"><time>'+clock(w.start)+'–'+clock(w.end)+'</time><strong>'+rate(w.rate)+'</strong><small>'+w.fail+' of '+w.n+'</small><b>'+ (w.pass?'PASS':'REVIEW') +'</b></div>').join('');
 const simRate=$('sim-rate'),simVolume=$('sim-volume');
 function modelRecovery(){
  const limit=simRate.valueAsNumber, volume=simVolume.valueAsNumber;
  if(!Number.isFinite(limit)||limit<0||limit>100||!Number.isInteger(volume)||volume<0||volume>10000){$('sim-result').textContent='Enter a rate from 0 to 100 and a whole attempt count from 0 to 10,000.';$('sim-gates').replaceChildren();return;}
  const rows=d.windows.map(w=>{const reasons=[];if(w.n<volume)reasons.push('Volume below minimum');if(w.rate*100>limit)reasons.push('Failure rate above limit');if(w.cfg!==0||w.duplicate!==0)reasons.push('Hard control failed');return [w,reasons]});
  $('sim-result').textContent=rows.filter(([,r])=>!r.length).length+' of '+rows.length+' windows pass these assumptions. Zero configuration rejects and duplicate approvals remain mandatory.';
  $('sim-gates').innerHTML=rows.map(([w,reasons])=>'<div class="gate"><time>'+clock(w.start)+'–'+clock(w.end)+'</time><small>'+w.n+' attempts · '+rate(w.rate)+'</small><b class="'+(reasons.length?'review':'')+'">'+(reasons.length?reasons.join('; '):'PASS')+'</b></div>').join('');
 }
 simRate.addEventListener('input',modelRecovery);simVolume.addEventListener('input',modelRecovery);
 $('sim-reset').addEventListener('click',()=>{simRate.value=String(100*d.threshold);simVolume.value='0';modelRecovery();});
 simRate.value=String(100*d.threshold);modelRecovery();
 $('lineage').textContent=num(d.source_rows)+' source rows, including revisions and redeliveries. '+num(d.intents)+' unique intents after staging.';
 const paintAudit=()=>{$('sample').innerHTML=table(['Intent','Time','Merchant','First response','Approved at'],d.sample[$('outcome').value].slice(0,6).map(r=>[r.intent,clock(r.minute),r.merchant,r.first_code,r.approved_at===null?'—':clock(r.approved_at)]),'Selected intent evidence');};
 $('outcome').addEventListener('change',paintAudit);paintAudit();
 const merchants=()=>{
    const k=$('merchant-metric').value;
    const rank=Object.entries(d.merchants).sort((a,b)=>b[1][k]-a[1][k]);
    const max=Math.max(1,...rank.map(([,r])=>r[k]));
    $('merchant-bars').innerHTML=rank.map(([name,r])=>'<div class="merchant"><span>'+escape(name)+
      '</span><i aria-hidden="true"><b style="width:'+100*r[k]/max+'%"></b></i><strong>'+
      (k==='value'?money(r[k]):num(r[k]))+'</strong></div>').join('');
 };
 $('merchant-metric').addEventListener('change',merchants);merchants();
 const colors=['#a72f40','#376b81','#665844'];
 const render=()=>{
   const idx=Number($('bucket').value), cur=d.slices[idx];
   const picked=[0,...Array.from($('series').querySelectorAll('input:checked'),el=>Number(el.value))];
   const W=Math.max(260,$('trend').clientWidth),H=205,L=36,R=15,T=24,B=24;
   const peak=Math.max(.4,Math.ceil(Math.max(...d.slices.flatMap(b=>b.groups.map(g=>g.rate)))*10)/10);
   const x=m=>L+m/140*(W-L-R),y=v=>H-B-v/peak*(H-B-T);
   const ticks=[0,.25,.5,.75,1].map(z=>'<path d="M'+L+' '+y(z*peak)+'H'+(W-R)+'" stroke="#ded4c8"/><text x="'+(L-6)+'" y="'+(y(z*peak)+3)+'" text-anchor="end">'+Math.round(100*z*peak)+'%</text>').join('');
   const phases='<rect x="'+x(45)+'" y="'+T+'" width="'+(x(100)-x(45))+'" height="'+(H-B-T)+'" fill="#f3d8d6" opacity=".63"/>'+
     '<text x="'+x(72.5)+'" y="16" text-anchor="middle" class="chart-label">ROLL OUT → ROLLBACK</text>'+
     [45,100].map(t=>'<path d="M'+x(t)+' '+T+'V'+(H-B)+'" stroke="#a04950" stroke-dasharray="3 4"/>').join('');
   const line=picked.map(i=>'<polyline fill="none" stroke="'+colors[i]+'" stroke-width="'+(i===0?2.8:1.7)+'" '+(i===2?'stroke-dasharray="4 3" ':'')+'points="'+d.slices.map(b=>x(b.minute+2.5)+','+y(b.groups[i].rate)).join(' ')+'"/>').join('');
   const here=x(cur.minute+2.5);
   const marks='<path d="M'+here+' '+T+'V'+(H-B)+'" stroke="#342b27" opacity=".8"/>'+picked.map(i=>'<circle cx="'+here+'" cy="'+y(cur.groups[i].rate)+'" r="'+(i===0?5:3)+'" fill="'+colors[i]+'" stroke="white" stroke-width="1.4"/>').join('');
   const times=[0,45,100,140].map((t,i)=>'<text x="'+x(t)+'" y="'+(H-6)+'" text-anchor="'+(i===0?'start':i===3?'end':'middle')+'">'+clock(t)+'</text>').join('');
   $('trend').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="First-pass failure rate by five-minute window. Use the slider below for exact values.">'+phases+ticks+line+marks+times+'</svg>';
   $('clock').textContent=clock(cur.minute)+'–'+clock(cur.minute+5);
   $('bucket').setAttribute('aria-valuetext',$('clock').textContent);
   $('reading').textContent=picked.map(i=>who[i]+': '+rate(cur.groups[i].rate)+' ('+cur.groups[i].fail+'/'+cur.groups[i].n+')').join('  ·  ');
 };
 $('bucket').addEventListener('input',render);$('series').addEventListener('change',render);
 let width=0;new ResizeObserver(([e])=>{const w=Math.round(e.contentRect.width);if(w!==width){width=w;render();}}).observe($('trend'));render();
})();
