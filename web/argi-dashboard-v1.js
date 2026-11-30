/* ARGI: weekly geographic observations, fixed comparable vendor cohort. */
(function(){
const root=document.getElementById("ari-geographic-index");if(!root)return;
const add=(p,t,s)=>{const e=document.createElement(t);if(s!=null)e.textContent=s;p.append(e);return e};
fetch(root.dataset.feed,{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("feed");return r.json()}).then(d=>{
root.replaceChildren();add(root,"h2","AI Rater Geographic Index (ARGI)");
const controls=add(root,"div");controls.style.cssText="display:flex;flex-wrap:wrap;gap:12px";
function select(label,opts){const l=add(controls,"label",label+" ");const s=add(l,"select");opts.forEach(([v,t])=>{add(s,"option",t).value=v});return s}
const names=[...new Set(d.weeks.flatMap(w=>Object.keys(w.vendors)))];
const families=[...new Set(d.weeks.flatMap(w=>Object.values(w.vendors).flatMap(r=>Object.keys(r?.families||{}))))].sort();
const vendor=select("Vendor",[["all","Comparable vendors"],...names.map(n=>[n,n])]);
const family=select("Project",[["core","Core AI Rating"],["all","All catalog listings"],...families.map(n=>[n,n])]);
const level=select("Geography",[["country","Countries"],["region","Regions"],["status","Geographic status"]]);
const metric=select("Metric",[["count","Vacancies"],["share","Association share"],["index","Index (baseline = 100)"]]);
const info=add(root,"p"),pick=add(root,"div"),chart=add(root,"div");chart.style.cssText="height:420px;width:100%";
const coverage=add(root,"section");
const snapshot=add(root,"section");
snapshot.style.cssText="border:1px solid #dbe2ec;border-radius:12px;padding:18px;margin:18px 0;background:#f8fafc";
let selected=new Set(),instance;
function counts(row){
 if(!row)return null;
 if(level.value==="status"){const s=row.geographic_status_by_family;if(!s)return null;const keys=family.value==="all"?Object.keys(s):family.value==="core"?d.core_families:[family.value];const out={Mapped:0,Global:0,Unmapped:0,"Other / unknown":0};for(const k of keys){const x=s[k];if(!x)continue;out.Mapped+=x.mapped;const raw=x.no_country_statuses||{};out.Global+=raw.global||0;out.Unmapped+=raw.unmapped||0;out["Other / unknown"]+=x.no_country-(raw.global||0)-(raw.unmapped||0);}return out;}
 if(level.value==="country"&&family.value==="all")return row.countries??null;
 const source=level.value==="country"?row.families:row.regions_by_family;
 if(!source)return null;
 const keys=family.value==="all"?Object.keys(source):family.value==="core"?d.core_families:[family.value];
 const out={};keys.forEach(k=>Object.entries(source[k]||{}).forEach(([c,n])=>out[c]=(out[c]||0)+n));return out;
}
function render(reset){
 const eligible=d.weeks.filter(w=>names.some(n=>counts(w.vendors[n])!==null));
 const cohort=vendor.value==="all"?names.filter(n=>eligible.length&&eligible.every(w=>counts(w.vendors[n])!==null&&w.vendors[n].coverage!=null&&JSON.stringify(w.vendors[n].coverage)===JSON.stringify(eligible[0].vendors[n].coverage))):[vendor.value];
 const reference=d.weeks.slice().reverse().find(w=>cohort.length&&cohort.every(n=>counts(w.vendors[n])!==null));
 const rows=d.weeks.map(w=>{const out={};if(!reference||!cohort.length||cohort.some(n=>counts(w.vendors[n])===null||JSON.stringify(w.vendors[n].coverage)!==JSON.stringify(reference.vendors[n].coverage)))return null;for(const n of cohort)for(const [k,v] of Object.entries(counts(w.vendors[n])))out[k]=(out[k]||0)+v;return out});
 const statusRows=d.weeks.map(w=>{
 const out={mapped:0,no_country:0,raw:{}};
 if(!cohort.length)return null;
 for(const n of cohort){
 const s=w.vendors[n]?.geographic_status_by_family;if(!s||!rows[d.weeks.indexOf(w)])return null;
 const ks=family.value==="all"?Object.keys(s):family.value==="core"?d.core_families:[family.value];
 for(const k of ks){const x=s[k];if(!x)continue;out.mapped+=x.mapped;out.no_country+=x.no_country;for(const [a,v] of Object.entries(x.no_country_statuses||{}))out.raw[a]=(out.raw[a]||0)+v;}
 }return out;
 });
 const baseIndex=rows.findIndex(x=>x!==null),base=rows[baseIndex]||{};
 const keys=[...new Set(rows.flatMap(r=>Object.keys(r||{})))].sort();
 if(reset){selected=new Set((level.value==="country"?["US","IN","ID","PH"]:level.value==="status"?["Mapped","Global","Unmapped"]:["North America","South Asia","Southeast Asia","Europe"]).filter(k=>keys.includes(k)));if(!selected.size)keys.slice(0,4).forEach(k=>selected.add(k))}
 pick.replaceChildren();const l=add(pick,"label","Compare geographies (multiple selection) ");const s=add(l,"select");s.multiple=true;s.size=5;keys.forEach(k=>{const o=add(s,"option",k);o.value=k;o.selected=selected.has(k)});s.onchange=()=>{selected=new Set(Array.from(s.selectedOptions,o=>o.value));draw()};
 const latestSnapshot=d.weeks.at(-1);
 const latestStats={mapped:0,global:0,unmapped:0,other:0,vendors:0,total:0};
 for(const row of Object.values(latestSnapshot?.vendors||{})){
  if(!row?.geographic_status_by_family)continue;
  latestStats.vendors++;
  for(const entry of Object.values(row.geographic_status_by_family)){
   latestStats.mapped+=entry.mapped||0;
   const raw=entry.no_country_statuses||{};
   latestStats.global+=raw.global||0;
   latestStats.unmapped+=raw.unmapped||0;
   latestStats.other+=(entry.no_country||0)-(raw.global||0)-(raw.unmapped||0);
  }
 }
 latestStats.total=latestStats.mapped+latestStats.global+latestStats.unmapped+latestStats.other;
 snapshot.replaceChildren();
 add(snapshot,"h3","Latest geographic coverage · "+(latestSnapshot?.date||"unavailable"));
 add(snapshot,"p",latestStats.total+" observed listings across "+latestStats.vendors+" available sources: "+latestStats.mapped+" mapped · "+latestStats.global+" global · "+latestStats.unmapped+" unmapped"+(latestStats.other?" · "+latestStats.other+" other":"")+". This snapshot includes every observed vendor and is not a comparable historical cohort.");
 function draw(){
 info.textContent="Sources: "+(cohort.join(", ")||"No comparable cohort")+" · Baseline: "+(d.weeks[baseIndex]?.date||"unavailable")+" · Missing observations are gaps. Shares use all geographic associations (status mode uses unique listings).";
 if(!window.echarts){chart.textContent="Chart library unavailable.";return}
 if(instance)instance.dispose();instance=window.echarts.init(chart);
 instance.setOption({tooltip:{trigger:"axis"},legend:{bottom:0},grid:{left:60,right:20,bottom:85},xAxis:{type:"time"},yAxis:{type:"value",min:0},dataZoom:[{type:"inside"},{type:"slider",bottom:30}],series:[...selected].map(k=>({name:k,type:"line",connectNulls:false,data:d.weeks.map((w,i)=>{const row=rows[i];if(!row)return [w.date,null];const n=row[k]||0,total=Object.values(row).reduce((a,b)=>a+b,0);return [w.date,metric.value==="index"?(base[k]>0?100*n/base[k]:null):metric.value==="share"?(total?100*n/total:null):n]})}))});
 }
 coverage.replaceChildren();
 const latest=statusRows.findLast(x=>x!==null);
 if(latest){const i=statusRows.lastIndexOf(latest),total=latest.mapped+latest.no_country;add(coverage,"h3","Geographic coverage · "+d.weeks[i].date);add(coverage,"p",total?(100*latest.mapped/total).toFixed(1)+"% mapped · "+latest.no_country+" without country": "No listings");add(coverage,"p","No-country source statuses: "+Object.entries(latest.raw).map(([k,v])=>k+": "+v).join(" · "));}
 else add(coverage,"p","Geographic coverage unavailable for selected sources.");
 draw();
}
[vendor,family,level].forEach(s=>s.onchange=()=>render(true));metric.onchange=()=>render(false);render(true);
add(root,"p","Regional counts deduplicate listings within each region. Multi-region listings may count in several regions. Vacancy observations do not measure actual task volume or prove labor-cost arbitrage.");
}).catch(()=>{root.textContent="Geographic intelligence temporarily unavailable."});
})();