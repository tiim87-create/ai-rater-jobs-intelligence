const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 const jobs=JSON.parse(fs.readFileSync('data/jobs.json','utf8'));
 const summary=JSON.parse(fs.readFileSync('data/summary.json','utf8'));
 const history=JSON.parse(fs.readFileSync('data/history.json','utf8'));
 // Fixture time follows the dataset so historical regression runs remain reproducible.
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport});
 await page.clock.setFixedTime(new Date(jobs.generated_at));
 await page.route('https://raw.githubusercontent.com/**/data/*',r=>{
 const name=r.request().url().split('/').pop();
 return r.fulfill({json:({'jobs.json':jobs,'summary.json':summary,'history.json':history})[name]||{}});
 });
 await page.route('https://unpkg.com/**',r=>r.abort());
 await page.setContent('<section id="ari-multivendor"><select id="ari-mv-vendor"><option value="">All</option></select><select id="ari-mv-country"><option value="">All</option></select><select id="ari-mv-family"><option value="">All</option></select><select id="ari-mv-mode"><option value="heat">Heat</option><option value="bubbles">Bubbles</option></select><button id="ari-mv-reset">Reset</button><div id="ari-mv-map"></div><p id="ari-mv-summary"></p><table><tbody id="ari-mv-results"></tbody></table></section>');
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
 await page.click('#ari-mv-reset');
 await page.close();
 console.log('PASS browser DOM',viewport.width);
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
