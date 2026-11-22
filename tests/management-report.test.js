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
 assert.deepEqual(r.rows,[{key:'buyer',opening:110,charges:45,paid:50,closing:105}]);
});
