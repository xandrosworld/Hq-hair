import test from 'node:test';import assert from 'node:assert/strict';
import {accountingReceiptCSV,accountingCollectionSummaryCSV} from '../accounting-export.js';
import {periodDashboard} from '../period-dashboard.js';import {parseReportCSV,reportWorkbook} from '../report-workbook.js';import ExcelJS from 'exceljs';import {countries,countryLabels} from '../countries.js';
test('collection export reconciles receipts, shipping and recovery across months',async()=>{
 const o={id:'a',orderCode:'0001',sale:'Judy',stage:8,approvedAt:'2026-09-01',items:[{kind:'base',qty:1,price:100}],shippingFee:20,payments:[{id:'p1',amount:40,confirmed:true,confirmedAt:'2026-09-02',exchangeRate:25000},{id:'p2',amount:80,confirmed:true,confirmedAt:'2026-10-02',exchangeRate:26000},{id:'p3',amount:50,confirmed:false}]};
 const period={from:'2026-09-01',to:'2026-10-18'},report=periodDashboard([o],period,'2026-10-18'),csv=accountingReceiptCSV([o],report),rows=parseReportCSV(csv);
 assert.equal(rows.length,3);assert.equal(rows[1][0],'Thanh toán đơn hàng');assert.equal(rows[2][0],'Tiền hàng thu ngoài kỳ');assert.deepEqual(rows[1].slice(5,9),['40','20','0','20']);assert.deepEqual(rows[2].slice(5,9),['80','0','80','0']);
 const summary=accountingCollectionSummaryCSV([o],report,period);assert.equal(parseReportCSV(summary)[1][0],'Tổng thu');
 const wb=new ExcelJS.Workbook();await wb.xlsx.load(await reportWorkbook(csv,summary));assert.ok(wb.getWorksheet('Chi tiết').getCell('D2').value instanceof Date);assert.equal(wb.getWorksheet('Chi tiết').getCell('B2').value,'0001');assert.equal(wb.getWorksheet('Tổng hợp').getCell('B2').value,120);
});
test('customer and shipping catalog covers previously missing destinations',()=>{assert.ok(countries.length>=249);for(const name of ['Latvia','Lithuania','Pakistan','Bangladesh','Peru'])assert.ok(countryLabels[name]);assert.equal(new Set(countries).size,countries.length)});

test('legacy receipt without id retains bank date and monthly splits for all-time',()=>{
 const o={id:'old',orderCode:'LEGACY',stage:8,approvedAt:'2026-08-01',items:[{kind:'base',qty:1,price:100}],payments:[{amount:20,confirmed:true,confirmedAt:'2026-08-02',receivedDate:'2026-08-01',exchangeRate:25000},{amount:80,confirmed:true,confirmedAt:'2026-10-01',receivedDate:'2026-09-30',exchangeRate:26000}]};
 const r=periodDashboard([o],'','2026-10-18'),rows=parseReportCSV(accountingReceiptCSV([o],r));assert.equal(r.currentReceipts,20);assert.equal(r.recoveredDebt,80);assert.equal(rows[1][4],'2026-08-01');assert.equal(rows[2][4],'2026-09-30');assert.equal(r.currentReceipts+r.recoveredDebt,r.revenuePaid);
});
test('unclassified money is explicit in details and reconciliation',()=>{
 const o={id:'missing',orderCode:'MISSING',stage:8,items:[{kind:'base',qty:1,price:100}],payments:[{amount:80,confirmed:true,confirmedAt:'2026-10-01'}]};
 const r=periodDashboard([o],'2026-10','2026-10-18'),rows=parseReportCSV(accountingReceiptCSV([o],r));assert.equal(rows[1][13],'80');assert.equal(rows[1][14],'Chưa có tỷ giá');assert.ok(accountingCollectionSummaryCSV([o],r,'2026-10').includes('Tiền chưa phân loại'));
});
