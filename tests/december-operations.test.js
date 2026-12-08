import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {productionCancellation} from '../production-cancellation.js';
import {applyAccounting} from '../accounting.js';
import {applyFactoryWorkflow} from '../factory-workflow.js';
import {catalogValues,salePriceAvailable} from '../order-catalog.js';
import {reportWorkbook} from '../report-workbook.js';

test('sale cancellation requires the assigned Sale, factory stop and accounting decision',()=>{
 const order={stage:4,orderCode:'HQ-1',ownerId:'s',production:{status:'paused'},payments:[{confirmed:true,amount:10}],items:[{kind:'base',qty:1,price:40}]};
 const sale={role:'sale',id:'s'},factory={role:'factory',id:'f'},accounting={role:'accounting',id:'a'},note={text:'Khách hủy sản xuất'},event=()=>{};
 assert.throws(()=>productionCancellation(order,{...sale,id:'other'},'request-production-cancel',note,event));
 productionCancellation(order,sale,'request-production-cancel',note,event);
 assert.throws(()=>applyAccounting(order,accounting,'accounting-forfeit',note,event));
 applyFactoryWorkflow(order,factory,'factory-status',{status:'producing'},event);
 assert.equal(order.production.status,'producing');
 const proceeding=structuredClone(order);
 applyFactoryWorkflow(proceeding,factory,'factory-status',{status:'sale_check'},event);
 assert.equal(proceeding.productionCancellation,undefined);
 productionCancellation(order,factory,'confirm-production-stop',{},event);
 assert.equal(order.cancelledAt,undefined);
 assert.throws(()=>applyFactoryWorkflow(order,factory,'factory-status',{status:'producing'},event));
 applyAccounting(order,accounting,'accounting-forfeit',note,event);
 assert.equal(order.finalPaymentCheck.deposit,10);
 assert.equal(order.stage,10);
});
test('retired choices hide price picks and restored choices reappear',()=>{
 const price={product:'Weft',tier:'Basic',segment:'Basic',lengthCm:45},data={prices:[price],orderCatalog:{lengthCm:[{value:'45',active:false}]}};
 assert.ok(!catalogValues(data,'lengthCm').includes('45'));
 assert.ok(!salePriceAvailable(price,data));
 data.orderCatalog.lengthCm[0].active=true;
 assert.ok(catalogValues(data,'lengthCm').includes('45'));assert.ok(salePriceAvailable(price,data));
});
test('dated collection workbook preserves codes, reports totals and excludes rates from sums',async()=>{
 const buf=await reportWorkbook('Ma don,Tổng thu USD,Tỷ giá khoản thu (VND/USD)\n001,10,25000','Chỉ tiêu,USD,VND\nTổng thu,10,250000',{from:'2026-12-01',to:'2026-12-08'});
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(buf);const sheet=wb.getWorksheet('Chi tiết');
 assert.equal(sheet.getCell('A4').value,'001');assert.equal(sheet.getCell('B5').value,10);assert.ok(!sheet.getCell('C5').value);
});
