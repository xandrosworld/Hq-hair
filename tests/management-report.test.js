import test from 'node:test';
import assert from 'node:assert/strict';
import {managementReport} from '../management-report.js';
test('one-day report separates orders, confirmed cash, closing debt and customer receipt in Vietnam time',()=>{
 const order=(id,approvedAt,price)=>({id,customerId:'buyer',orderCode:id,stage:8,approvedAt,items:[{kind:'base',qty:1,price}],payments:[]});
 const a=order('A','2026-09-30',100),b=order('B','2026-10-01',50);
 a.shippingFee=10;a.receivedAt='2026-09-30T18:00:00Z';
 a.payments=[{confirmed:true,confirmedAt:'2026-10-01',amount:30}];
 b.discount=5;b.payments=[{confirmed:true,confirmedAt:'2026-10-01',amount:20}];
 const r=managementReport([a,b],{from:'2026-10-01',to:'2026-10-01'},'2026-11-01');
 assert.deepEqual(r.sections,[[50,5,0],[20,20,10],[110,45,50,105],[100,45,100,0,45]]);
 for(const [section,metrics] of r.detailGroups.entries()){
  for(const [line,rows] of metrics.entries()){
   assert.equal(rows.reduce((sum,row)=>sum+row.usd,0),r.sections[section][line]);
   const vnd=rows.some(row=>row.vnd===null)?null:rows.reduce((sum,row)=>sum+row.vnd,0);
   assert.equal(vnd,r.dong[section][line]);
  }
 }
 assert.deepEqual(r.detailGroups[1][0].map(row=>[row.code,row.usd]),[['A',20]]);
 assert.deepEqual(r.detailGroups[2][0].map(row=>row.date),['2026-09-30']);
 assert.deepEqual(r.rows,[{key:'buyer',opening:110,charges:45,paid:50,closing:105}]);
});

test('delivery details match USD subtotals and distinguish receipt and delivery exchange rates',()=>{
 const o={id:'A',orderCode:'A',customerId:'C',approvedAt:'2026-11-01',receivedAt:'2026-11-04',stage:9,
  accountingApproval:{exchangeRate:24000},customerFeedback:{exchangeRate:26000},items:[{kind:'base',qty:1,price:100}],
  payments:[{confirmed:true,amount:40,confirmedAt:'2026-11-01',exchangeRate:24000},{confirmed:true,amount:60,confirmedAt:'2026-11-03',exchangeRate:25000}]};
 const report=managementReport([o],{from:'2026-11-04',to:'2026-11-04'},'2026-11-05');
 assert.deepEqual(report.dong[3],[2460000,0,2600000,0,0]);
 for(const [i,rows] of report.details.entries())assert.equal(rows.reduce((sum,row)=>sum+row.usd,0),report.sections[3][i]);
 delete o.customerFeedback.exchangeRate;
 assert.equal(managementReport([o],{from:'2026-11-04',to:'2026-11-04'},'2026-11-05').dong[3][2],null);
});
