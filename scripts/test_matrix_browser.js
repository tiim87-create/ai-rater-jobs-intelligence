const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 const jobs=JSON.parse(fs.readFileSync('data/jobs.json','utf8'));
 const summary=JSON.parse(fs.readFileSync('data/summary.json','utf8'));
 const history=JSON.parse(fs.readFileSync('data/history.json','utf8'));

// Verify the real geographic source independently of the synthetic click fixture.
const geo = JSON.parse(fs.readFileSync('/tmp/matrix-world.geojson','utf8'));
const names = new Intl.DisplayNames(['en'],{type:'region'});
const aliases={GB:'United Kingdom',KR:'South Korea',CZ:'Czechia',TW:'Taiwan',RU:'Russia',VN:'Vietnam',HK:'Hong Kong',PS:'Palestine'};
const source=fs.readFileSync('web/job-matrix-v4.js','utf8');
const vm=require('node:vm');
const start=source.indexOf('function geoCode(p)');
const end=source.indexOf('function regionName(code)',start);
assert(start>=0&&end>start);
const geoCode=vm.runInNewContext(source.slice(start,end)+';geoCode');
const codes=new Set(geo.features.map(f=>geoCode(f.properties)));
const activeCodes=new Set(jobs.jobs.filter(j=>j.status==='active').flatMap(j=>j.countries));
const missing=[...activeCodes].filter(c=>!codes.has(c));
assert.deepEqual(missing,[],'Active country codes missing from world GeoJSON');
console.log('PASS real GeoJSON coverage:',activeCodes.size,'active country codes');
 // Fixture time follows the dataset so historical regression runs remain reproducible.
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport});
 await page.clock.setFixedTime(new Date(jobs.generated_at));
 await page.route('https://raw.githubusercontent.com/**/data/*',r=>{
 const name=r.request().url().split('/').pop();
 return r.fulfill({json:({'jobs.json':jobs,'summary.json':summary,'history.json':history})[name]||{}});
 });
 await page.route('https://cdn.jsdelivr.net/gh/datasets/geo-countries@master/data/countries.geojson',r=>r.fulfill({json:{type:'FeatureCollection',features:[{type:'Feature',properties:{ADMIN:'United States of America','ISO3166-1-Alpha-2':'US'},geometry:{type:'Polygon',coordinates:[[[-125,25],[-65,25],[-65,49],[-125,49],[-125,25]]]}},{type:'Feature',properties:{name:'Spain','ISO3166-1-Alpha-2':'ES'},geometry:{type:'Polygon',coordinates:[[[-9,36],[3,36],[3,43],[-9,43],[-9,36]]]}}]}}));
 await page.route('https://*.tile.openstreetmap.org/**',r=>r.abort());
 await page.route('https://unpkg.com/**',r=>r.abort());
 await page.setContent('<section id="ari-multivendor"><select id="ari-mv-vendor"><option value="">All</option></select><select id="ari-mv-country"><option value="">All</option></select><select id="ari-mv-family"><option value="">All</option></select><select id="ari-mv-mode"><option value="heat">Heat</option><option value="bubbles">Bubbles</option></select><button id="ari-mv-reset">Reset</button><div id="ari-mv-map" style="height:440px;width:100%"></div><p id="ari-mv-summary"></p><table><tbody id="ari-mv-results"></tbody></table></section>');
 await page.addStyleTag({path:'node_modules/leaflet/dist/leaflet.css'});
 await page.addScriptTag({path:'node_modules/leaflet/dist/leaflet.js'});
 await page.evaluate(()=>{const original=L.map; L.map=function(...args){const map=original.apply(this,args);window.testMap=map;return map;};});
 await page.addScriptTag({path:'web/job-matrix-v4.js'});
 await page.getByText('Validated official-source feed:',{exact:false}).waitFor();
 for(const [vendor,source] of Object.entries(summary.sources)){
 await page.selectOption('#ari-mv-vendor',vendor);
 assert.equal(await page.locator('#ari-mv-results tr').count(),source.count,vendor);
 assert.match(await page.locator('#ari-mv-summary').innerText(),new RegExp('^'+source.count+' listings'));
 }
 await page.selectOption('#ari-mv-vendor','TELUS Digital');
 await page.selectOption('#ari-mv-country','United States');
 const expected=jobs.jobs.filter(j=>j.vendor==='TELUS Digital'&&j.status==='active'&&j.countries.includes('US')).length;
 assert.equal(await page.locator('#ari-mv-results tr').count(),expected);
 await page.evaluate(()=>window.testMap.setView([39,-98],3,{animate:false}));
 await page.locator('#ari-mv-map .leaflet-overlay-pane path').first().click();
 await page.locator('.leaflet-popup-content strong').waitFor();
 assert.equal(await page.locator('.leaflet-popup-content strong').innerText(),'United States · '+expected+' listings');
 assert.equal(await page.locator('.leaflet-popup-content a').count(),expected);
 await page.selectOption('#ari-mv-mode','bubbles');
 await page.locator('.leaflet-popup-content').waitFor({state:'detached'});
 await page.evaluate(()=>window.testMap.setView([39,-98],3,{animate:false}));
 await page.locator('#ari-mv-map .leaflet-overlay-pane path').first().click();
 await page.locator('.leaflet-popup-content strong').waitFor();
 assert.equal(await page.locator('.leaflet-popup-content a').count(),expected);
 await page.selectOption('#ari-mv-country','Spain');
 await page.locator('.leaflet-popup-content').waitFor({state:'detached'});
 const spain=jobs.jobs.filter(j=>j.vendor==='TELUS Digital'&&j.status==='active'&&j.countries.includes('ES')).length;
 assert.equal(await page.locator('#ari-mv-results tr').count(),spain);
 if(spain){
 await page.evaluate(()=>window.testMap.setView([40,-3],4,{animate:false}));
 await page.locator('#ari-mv-map .leaflet-overlay-pane path').first().click();
 await page.locator('.leaflet-popup-content strong').waitFor();
 assert.equal(await page.locator('.leaflet-popup-content strong').innerText(),'Spain · '+spain+' listings');
 assert.equal(await page.locator('.leaflet-popup-content a').count(),spain);
 }
 await page.click('#ari-mv-reset');
 // Reconcile country filters for every vendor and active ISO code.
 for(const vendor of Object.keys(summary.sources)){
   await page.selectOption('#ari-mv-vendor',vendor);
   const active=jobs.jobs.filter(j=>j.vendor===vendor&&j.status==='active');
   for(const code of new Set(active.flatMap(j=>j.countries))){
     const name=aliases[code]||names.of(code);
     const options=await page.locator('#ari-mv-country option').evaluateAll(os=>os.map(o=>o.value));
     assert(options.includes(name),vendor+' '+code+' missing country option '+name+'; options='+options.join('|'));
     await page.selectOption('#ari-mv-country',name);
     assert.equal(await page.locator('#ari-mv-results tr').count(),active.filter(j=>j.countries.includes(code)).length,vendor+' '+code);
   }
   await page.selectOption('#ari-mv-country','');
 }
 console.log('PASS all vendor-country table filters',viewport.width);
 // Load real world geometry in a second page; verify Leaflet layer counts and popup link identities.
 await page.close();
 const world=await browser.newPage({viewport});
 await world.clock.setFixedTime(new Date(jobs.generated_at));
 await world.route('https://raw.githubusercontent.com/**/data/*',r=>r.fulfill({json:({'jobs.json':jobs,'summary.json':summary,'history.json':history})[r.request().url().split('/').pop()]||{}}));
 await world.route('https://cdn.jsdelivr.net/gh/datasets/geo-countries@master/data/countries.geojson',r=>r.fulfill({json:geo}));
 await world.route('https://*.tile.openstreetmap.org/**',r=>r.abort());
 await world.setContent('<section id="ari-multivendor"><select id="ari-mv-vendor"><option value="">All</option></select><select id="ari-mv-country"><option value="">All</option></select><select id="ari-mv-family"><option value="">All</option></select><select id="ari-mv-mode"><option value="heat">Heat</option><option value="bubbles">Bubbles</option></select><button id="ari-mv-reset">Reset</button><div id="ari-mv-map" style="height:440px;width:100%"></div><p id="ari-mv-summary"></p><table><tbody id="ari-mv-results"></tbody></table></section>');
 await world.addStyleTag({path:'node_modules/leaflet/dist/leaflet.css'});
 await world.addScriptTag({path:'node_modules/leaflet/dist/leaflet.js'});
 await world.evaluate(()=>{const original=L.map;L.map=function(...args){const map=original.apply(this,args);window.testMap=map;return map;};});
 await world.addScriptTag({path:'web/job-matrix-v4.js'});
 await world.getByText('Validated official-source feed:',{exact:false}).waitFor();
 await world.waitForFunction(()=>Object.values(window.testMap._layers).some(l=>l instanceof L.GeoJSON));
 for(const vendor of Object.keys(summary.sources)){
   await world.selectOption('#ari-mv-vendor',vendor);
   const active=jobs.jobs.filter(j=>j.vendor===vendor&&j.status==='active');
   for(const mode of ['heat','bubbles']){
     await world.selectOption('#ari-mv-mode',mode);
     const layers=await world.evaluate(()=>Object.values(window.testMap._layers).filter(l=>l instanceof L.Path&&l.getTooltip()).map(l=>l.getTooltip().getContent()));
     for(const code of new Set(active.flatMap(j=>j.countries))){
       const name=aliases[code]||names.of(code);
       const n=active.filter(j=>j.countries.includes(code)).length;
       assert(layers.includes(name+': '+n+(mode==='heat'?' sampled records':' records')),vendor+' '+mode+' '+code+' missing or wrong count');
     }
   }
 }
 console.log('PASS world map layer counts for all vendors',viewport.width);
 await world.close();
 console.log('PASS browser DOM',viewport.width);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
