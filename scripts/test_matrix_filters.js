const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('web/job-matrix-v4.js','utf8');
const start = source.indexOf('function activeFilteredRows()');
const end = source.indexOf('function detail(name)',start);
assert(start >= 0 && end > start, 'Shared filter missing');
assert(source.includes('var items=activeFilteredRows().filter('), 'Popup bypasses shared filter');
assert(source.includes('var rr=activeFilteredRows();'), 'Table/map bypass shared filter');
const rows = [
 {id:1,v:'TELUS Digital',c:'United States',family:'Ads',status:'Active'},
 {id:2,v:'TELUS Digital',c:'United States',family:'Ads',status:'Closed'},
 {id:3,v:'TELUS Digital',c:'India',family:'Search',status:'New'},
 {id:4,v:'RWS',c:'United States',family:'Ads',status:'Updated'},
 {id:5,v:'TELUS Digital',c:'Global',family:'Ads',status:'Active'}
];
const ctx = {rows,vendor:{value:''},country:{value:''},family:{value:''},matchesCountry:(r,n)=>r.c===n};
vm.createContext(ctx);
vm.runInContext(source.slice(start,end),ctx);
for(const v of ['', 'TELUS Digital','RWS']) for(const c of ['', 'United States','India','Global']) for(const f of ['', 'Ads','Search']){
 ctx.vendor.value=v;ctx.country.value=c;ctx.family.value=f;
 const expected=rows.filter(r=>r.id!==2&&(!v||r.v===v)&&(!c||r.c===c)&&(!f||r.family===f)).map(r=>r.id);
 assert.deepEqual(Array.from(ctx.activeFilteredRows(),r=>r.id),expected);
}
console.log('PASS: 36 filter combinations; closed listings excluded');
