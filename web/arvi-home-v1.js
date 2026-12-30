(function(){
const root=document.getElementById("ari-home-arvi");if(!root)return;
const add=(p,t,s)=>{const e=document.createElement(t);if(s!=null)e.textContent=s;p.append(e);return e};
const fmt=v=>v==null?"—":Number(v).toLocaleString("en-US");
fetch(root.dataset.feed,{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("feed");return r.json()}).then(d=>{
 if(!d.weeks?.length)throw Error("schema");
 const w=d.weeks.at(-1), names=Object.keys(w.vendors);root.replaceChildren();
 const label=add(root,"label","Metric ");const select=add(label,"select");select.setAttribute("aria-label","Vacancy count metric");select.style.cssText="max-width:100%;margin:0 0 6px;padding:5px";
 [["all","All catalog listings"],["core","Core AI Rating"]].forEach(([v,t])=>{const o=add(select,"option",t);o.value=v});
 const k=add(root,"p");k.style.fontWeight="600";
 const info=add(root,"p");info.style.cssText="font-size:.83em;margin:4px 0";
 const chart=add(root,"div");chart.style.height="285px";
 const value=(r)=>!r?null:select.value==="all"?r.count:r.market_segments?.["Core AI Rating"]||0;
 let ec=null;if(window.echarts)ec=echarts.init(chart);
 function render(){
  const total=names.reduce((a,n)=>a+(value(w.vendors[n])||0),0);
  k.textContent=fmt(total)+(select.value==="all"?" catalog listings":" core rating listings")+" · "+w.friday+" UTC";
  const one=w.vendors.OneForma;
  info.textContent=one?"OneForma: "+fmt(one.count)+" catalog projects, "+fmt(one.market_segments?.["Core AI Rating"]||0)+" core · weekly observation; live directory may be newer.":"Missing observations are not zero.";
  const series=names.map(name=>({name,type:"line",connectNulls:false,data:d.weeks.map(x=>[x.friday,value(x.vendors[name])])}));
  const b=d.onboarding_baselines?.OneForma;
  if(b)series.push({name:"OneForma · onboarding baseline",type:"scatter",symbol:"diamond",symbolSize:13,data:[[b.observed_at.slice(0,10),value(b)]]});
  if(ec)ec.setOption({tooltip:{trigger:"axis"},legend:{bottom:0,textStyle:{fontSize:10}},grid:{left:42,right:12,top:15,bottom:65},xAxis:{type:"time"},yAxis:{type:"value",min:0},series},true);
  else {chart.style.height="auto";chart.replaceChildren();names.forEach(n=>add(chart,"p",n+": "+fmt(value(w.vendors[n]))))}
 }
 select.addEventListener("change",render);render();
 if(ec&&window.ResizeObserver)new ResizeObserver(()=>ec.resize()).observe(chart);
}).catch(()=>{root.textContent="Preview unavailable. Explore the full vacancy index below."});
})();
