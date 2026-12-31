'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, 'BufferDays.html'),'utf8');
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)].map(x=>x[1]);
const lib = vm.runInNewContext(scripts[0]+'\nengine');
const {analyse, sample, importCSV, encodeCSV, fields, when, iso} = lib;
const example = () => structuredClone(sample);

test('standalone scripts compile, controls exist and remote requests are disabled',()=>{
  assert.equal(scripts.length,2);
  new vm.Script(scripts.join('\n'));
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for (const m of scripts[1].matchAll(/\$\('([\w]+)'\)/g)) assert.ok(ids.includes(m[1])||m[1]==='catchup',m[1]);
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/\bfetch\(|innerHTML|localStorage|<script src=/i);
});
test('example CSV round trip including UTF-8 marker',()=>{
  const csv=encodeCSV([fields,...sample.entries.map(r=>fields.map(k=>r[k]))]);
  assert.equal(JSON.stringify(importCSV(csv)),JSON.stringify(sample.entries));
});
test('real calendar days and alternate date format',()=>{
  assert.equal(iso(when('29/02/2024')),'2024-02-29');
  for(const d of ['29/02/2025','2026-02-30','2026-13-01','11-03-2024','']) assert.throws(()=>when(d));
});
test('malformed CSV is rejected and user text is escaped for spreadsheet export',()=>{
  for (const t of ['wrong,headers\na,b',fields.join(',')+'\n"bad',fields.join(',')+'\nabc',fields.join(',')+',date\nabc']) assert.throws(()=>importCSV(t));
  assert.match(encodeCSV([[' =2+3','@sum']]),/"' =2\+3","'@sum"/);
});
test('reject invalid, negative and fractional paise amounts',()=>{
  for(const a of ['1.001','-1','0','1e3','1,00','1000000000.01']) {
    const p=example();p.entries[0].amount=a;assert.throws(()=>analyse(p));
  }
});
test('reject oversized or unsafe input',()=>{
  const p=example();p.entries=Array(2001).fill(p.entries[0]);
  assert.throws(()=>analyse(p),/2,000/);
  assert.throws(()=>importCSV('A'.repeat(5000001)),/5 MB/);
});
test('late client payment moves the low below reserve and shows the first breach',()=>{
  const {base,stress,safe}=analyse(example());
  assert.equal(base.gap,0);
  assert.equal(stress.gap,420000);
  assert.equal(stress.low,-20000);
  assert.equal(stress.days[stress.first].date,'2026-07-07');
  assert.equal(stress.days[stress.lowDay].date,'2026-07-09');
  assert.equal(stress.below,5);
  assert.equal(safe,2);
});
test('salary on the same date as rent cannot cover the earlier outflow',()=>{
  const p=example();p.entries=p.entries.slice(0,2);
  p.entries[1].date=p.entries[0].date;p.delay=0;p.opening='8500';
  const {stress,safe}=analyse(p);
  assert.equal(stress.days[1].trough,-150000);
  assert.equal(stress.days[1].close,1450000);
  assert.equal(safe,-1);
});
test('month-end anchoring handles leap years without drifting in March',()=>{
  const series=lib.dates(when('2024-01-31'),'monthly',when('2024-02-01'),when('2024-04-30'));
  assert.deepEqual(Array.from(series,iso),['2024-02-29','2024-03-31','2024-04-30']);
});
test('first date, weekly cadence and end date are inclusive',()=>{
  const d=when('2024-02-29');
  assert.deepEqual(Array.from(lib.dates(d-14,'weekly',d,d+14)),[d,d+7,d+14]);
  assert.equal(lib.dates(d-1,'once',d,d+30).length,0);
});
test('only flexible receipts can leave the horizon',()=>{
  const p=example();p.delay=30;
  const r=analyse(p);
  assert.equal(r.stress.deferred,1600000);
  assert.equal(r.stress.days[15].income,700000);
  assert.equal(r.stress.days.at(-1).close,r.base.days.at(-1).close-1600000);
});
test('cash identity holds for each day across every delay',()=>{
  const p=example();
  for(let k=0;k<=30;k++){
    p.delay=k;
    const r=analyse(p);
    let last=r.opening;
    for (const d of r.stress.days) {
      assert.equal(d.trough,last-d.out);
      assert.equal(d.close,d.trough+d.income);
      last=d.close;
    }
    assert.equal(r.stress.gap===0,k<=r.safe);
  }
});
test('negative opening, reserve equality and exact paise',()=>{
  const p=example();p.entries=[];p.reserve='0';p.opening='-0.01';
  assert.equal(analyse(p).base.gap,1);
  p.opening='0';
  assert.equal(analyse(p).base.gap,0);
  assert.equal(analyse(p).movable,false);
});
test('mixed headers, Indian amounts and quoted labels survive import',()=>{
  const p=example();
  p.entries=importCSV('flow,label,amount,date,flexible,repeat\nout,"Rent, desk","1,20,000.05",01/07/2026,no,monthly');
  assert.equal(analyse(p).base.days[0].out,12000005);
  assert.equal(lib.daily(p).trim().split('\n').length,31);
});
test('reject impossible delay, forecast or movable expense',()=>{
  for(const v of [{delay:31},{delay:0.5},{horizon:15},{reserve:'-5'}]) assert.throws(()=>analyse({...sample,...v}));
  const p=example();p.entries[0].flexible='yes';assert.throws(()=>analyse(p),/Only income/);
});
test('DueLens detail import requires an explicit catch-up date and rejects repeated invoices',()=>{
  const p=example(),csv="﻿\"as_of\",\"id\",\"customer\",\"due\",\"open_inr\",\"days_overdue\",\"bucket\"\n\"2026-06-30\",\"IN-218\",\"Sandstone\",\"2026-03-02\",11700,120,\"91+ days\"\n\"2026-06-30\",\"IN-217\",\"North Kite\",\"2026-04-03\",18300,88,\"61–90 days\"\n\"2026-06-30\",\"IN-220\",\"North Kite\",\"2026-05-13\",5600,48,\"31–60 days\"\n\"2026-06-30\",\"IN-216\",\"North Kite\",\"2026-06-12\",24200,18,\"16–30 days\"\n\"2026-06-30\",\"IN-215\",\"Sea Glass\",\"2026-06-22\",7250.4,8,\"1–15 days\"\n\"2026-06-30\",\"IN-222\",\"Lotus Works\",\"2026-06-26\",2450,4,\"1–15 days\"\n\"2026-06-30\",\"IN-219\",\"Sea Glass\",\"2026-07-02\",8420,0,\"Current\"\n\"2026-06-30\",\"IN-221\",\"Lotus Works\",\"2026-06-30\",4500,0,\"Current\"\n";
  assert.throws(()=>lib.fromDueLens(csv,p),/collection date/);
  const add=lib.fromDueLens(csv,p,'2026-07-03');
  assert.equal(add.length,8);
  assert.equal(add.filter(r=>r.date==='2026-07-03').length,7);
  p.entries.push(...add);
  assert.equal(analyse(p).base.days[2].income,7400040);
  assert.throws(()=>lib.fromDueLens(csv,p,'2026-07-03'),/already/);
});

const invoices = (...rows) => encodeCSV([['as_of','id','customer','due','open_inr'],
  ...rows.map(([id,name,amount])=>['2026-06-30',id,name,'2026-07-03',amount])]);

test('a renamed customer and lower open balance cannot duplicate a saved receipt',()=>{
  const p={...example(),entries:[],opening:'0'};
  const initial=invoices(['IN-216','North Kite',24200]).replace('2026-06-30','2026-06-29');
  p.entries=lib.fromDueLens(initial,p);
  const restored=JSON.parse(JSON.stringify(p));
  const next=invoices(['IN-217','North Kite',5600],['in-216','North Kite Studio',14200]);
  assert.throws(()=>lib.fromDueLens(next,restored),/Row 2 .*in-216.*already.*Edit/);
  assert.equal(JSON.stringify(restored),JSON.stringify(p));
  assert.equal(analyse(restored).base.days.at(-1).close,2420000);
});

test('match whole invoice IDs with the same whitespace and Unicode rules as DueLens',()=>{
  const p=example();
  p.entries=lib.fromDueLens(invoices(['É  12','Studio · East',50]),p);
  assert.throws(()=>lib.fromDueLens(invoices(['e\u0301 12','Studio',30]),p),/already/);
  const distinct=invoices(['É 120','Studio · East',50],['É 1','Studio · East',50]);
  assert.equal(lib.fromDueLens(distinct,p).length,2);
  assert.throws(()=>lib.fromDueLens(invoices(['X','A',1],['x','B',2]),p),/Duplicate invoice ID/);
});

test('check income labels even when IDs contain a separator, without matching unrelated bills',()=>{
  const p=example();
  p.entries=lib.fromDueLens(invoices(['A · 01','Studio',120]),p);
  assert.throws(()=>lib.fromDueLens(invoices(['A · 01','New name',100]),p),/already/);
  p.entries[0].flow='out';
  p.entries[0].flexible='no';
  assert.equal(lib.fromDueLens(invoices(['A · 01','New name',100]),p).length,1);
  assert.throws(()=>lib.fromDueLens(invoices(['A · 01','Studio',120]),p),/label is already/);
});

test('payroll example preserves every delay offered by the portfolio',()=>{
  for (let delay=0; delay<=7; delay++) {
    const p=lib.payrollCase('#payroll-'+delay);
    const {stress,safe}=analyse(p);
    assert.equal(p.delay,delay);
    assert.equal(safe,1);
    assert.equal(stress.days[2+delay].income,5000000);
    assert.equal(stress.days[4].out,6000000);
    assert.equal(stress.low,delay<2?7000000:2000000);
    assert.equal(stress.first,delay<2?-1:4);
    assert.equal(stress.gap,delay<2?0:1000000);
    assert.equal(stress.days.at(-1).close,7000000);
  }
});

test('same-day payroll shortfall survives plan restore and daily CSV export',()=>{
  const p=JSON.parse(JSON.stringify(lib.payrollCase('#payroll-2')));
  const {stress,events}=analyse(p);
  assert.equal(stress.below,1);
  assert.equal(stress.days[4].close,7000000);
  assert.deepEqual(Array.from(events[4],e=>e.label),['Payroll','Client invoice']);
  assert.match(lib.daily(p).split('\n')[5],/^"2026-07-05",2,30000,70000,50000,60000,20000,70000,10000\r?$/);
});

test('only the eight fixed payroll links select a separate fictional plan',()=>{
  for(const key of ['','#case','#payroll-8','#payroll-01','#payroll--1','#payroll-1&opening=123','#payroll-1.5'])
    assert.equal(lib.payrollCase(key),null);
  const p=lib.payrollCase('#payroll-1');
  p.entries.length=0;
  assert.equal(lib.payrollCase('#payroll-1').entries.length,2);
  assert.equal(sample.opening,'18000');
});

const scheduled = (...rows) => encodeCSV([
  ['as_of','id','customer','due','open_inr','expected_date'],
  ...rows.map(([id,amount,date,due='2026-06-21'])=>['2026-06-30',id,'Kite',due,amount,date])
]);
test('individual collection dates reveal a payroll gap even with the same closing cash',()=>{
  const p=lib.payrollCase('#payroll-0');
  p.entries=p.entries.filter(r=>r.flow==='out');
  const forecast=date=>{
    const add=lib.fromDueLens(scheduled(['A',5000,'03/07/2026'],['B',45000,date]),p,'2026-07-03');
    return analyse({...p,entries:p.entries.concat(add)}).base;
  };
  const early=forecast('2026-07-03'), late=forecast('2026-07-06');
  assert.equal(early.gap,0);
  assert.equal(late.gap,500000);
  assert.equal(late.days[late.first].date,'2026-07-05');
  assert.equal(late.days[5].close,7000000);
  assert.equal(early.days[5].close,late.days[5].close);
  assert.equal(p.entries.length,1);
});
test('blank expected dates use the previous fallback rules and explicit dates override due dates',()=>{
  const p=example();
  const csv=scheduled(['A',1,''],['B',2,'','2026-07-05'],['C',3,'2026-07-10','2026-07-06']);
  assert.throws(()=>lib.fromDueLens(csv,p),/collection date/);
  assert.deepEqual(Array.from(lib.fromDueLens(csv,p,'2026-07-04'),x=>x.date),
    ['2026-07-04','2026-07-05','2026-07-10']);
});
test('an invalid or pre-plan expected date fails the entire batch even with a fallback',()=>{
  const p=example(), before=JSON.stringify(p);
  for (const bad of ['2026-06-30','31/06/2026','next week']) {
    assert.throws(()=>lib.fromDueLens(scheduled(['A',1,''],['B',2,bad]),p,'2026-07-04'),/Row 2 .*expected_date/);
  }
  assert.equal(JSON.stringify(p),before);
});
test('dated overdue invoices need no fallback and still obey delay, window and duplicate checks',()=>{
  const p={...example(),entries:[],delay:1,horizon:14};
  const csv=scheduled(['A',0.31,'2026-07-01'],['B',20,'2026-07-14'],['C',19,'2026-07-15']);
  p.entries=lib.fromDueLens(csv,p);
  const {stress,base}=analyse(p);
  assert.equal(base.days[0].income,31);
  assert.equal(stress.days[1].income,31);
  assert.equal(stress.deferred,2000);
  assert.equal(base.days.reduce((n,x)=>n+x.income,0),2031);
  assert.throws(()=>lib.fromDueLens(csv,p),/already/);
});

test('purchase calendar agrees with an independent day-by-day deduction',()=>{
 for(let delay=0;delay<=30;delay++){
  const p=example();p.delay=delay;
  const {stress,reserve}=analyse(p);
  for(const amount of [1,500000,1000000,5000000]){
   const first=stress.days.find((_,i)=>stress.days.every((d,j)=>d.trough-(j>=i?amount:0)>=reserve));
   assert.equal(lib.purchase(stress,reserve,amount)?.date,first?.date);
  }
 }
});
