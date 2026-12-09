import {approvalDate} from './order-identity.js';
import {receiptPartition} from './report-range.js';
import {accountingCurrencies} from './accounting-currencies.js';
import {csvCell} from './reporting.js';
import {receivablesAt} from './period-dashboard.js';
import {deliveryDate} from './delivery-days.js';
import {money,round,totals} from './shared.js';
import {parseReportCSV} from './report-workbook.js';
import {vnd} from './receipt-fx.js';
export const accountingMetrics=[['discount','discount','Giảm giá'],['revenue','revenue','Giá trị đơn duyệt trong kỳ'],['cash','revenuePaid','Tổng tiền hàng thu về'],['current','currentReceipts','Tiền hàng thu kỳ này'],['recovered','recoveredDebt','Tiền hàng thu ngoài kỳ'],['debt','debt','Tổng tiền còn phải thu'],['shipping','shippingPaid','Tổng thu phí vận chuyển'],['total','paid','Tổng thu'],['damages','damages','Bồi thường / thiệt hại']];
export function accountingSummaryRows(orders,report,period){
 const rates=accountingCurrencies(orders,report,period);
 return accountingMetrics.map(([key,usd,label])=>[label,report[usd]??'Chưa đủ dữ liệu',key==='debt'?'Chỉ theo dõi USD':rates[key]??'Chưa có tỷ giá']);
}
export const accountingSummaryCSV=(orders,report,period)=>[['Chỉ tiêu','USD','VND'],...accountingSummaryRows(orders,report,period)].map(r=>r.map(csvCell).join(',')).join('\r\n');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function accountingPrintHTML(orders,report,period,sale){
 const rows=parseReportCSV(accountingCollectionSummaryCSV(orders,report,period)).slice(1).map(r=>r.map((v,i)=>i>0&&v!==''&&Number.isFinite(Number(v))?Number(v):v));
 const range=typeof period==='object'?`${period.from} → ${period.to}`:period||'Tất cả thời gian';
 return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Báo cáo thu tiền HQ HAIR</title><style>@page{size:A4;margin:16mm}body{font:13px Arial,sans-serif;color:#17384c}h1{font-size:23px}table{border-collapse:collapse;width:100%;margin-top:24px;table-layout:fixed}.summary th:first-child{width:40%}.summary tr.section{background:#eaf1f5;font-weight:bold}.summary tr.total{font-weight:bold}thead{display:table-header-group}th,td{overflow-wrap:anywhere;border-bottom:1px solid #ccd8df;padding:13px 10px;text-align:right}th:first-child,td:first-child{text-align:left}th{background:#eaf1f5}tr{break-inside:avoid}small{display:block;margin-top:18px;line-height:1.6}</style></head><body><h1>HQ HAIR · Báo cáo thu tiền</h1><p>Kỳ báo cáo: ${esc(range)} · ${esc(sale||'Toàn bộ Sale')}</p><table class="summary"><thead><tr><th>Chỉ tiêu</th><th>USD</th><th>VND</th></tr></thead><tbody>${rows.map(([label,usd,vietnam])=>`<tr class="${/^\d\./.test(label)?'section':['Tổng thu','Tổng tiền hàng thu về'].includes(label)?'total':''}"><td>${esc(label)}</td><td>${esc(typeof usd==='number'?money(usd):usd)}</td><td>${esc(typeof vietnam==='number'?vnd(vietnam):vietnam)}</td></tr>`).join('')}</tbody></table><small>Doanh thu và giảm giá theo tỷ giá duyệt đơn. Tiền đã thu theo tỷ giá từng khoản. Bồi thường theo tỷ giá riêng khi ghi nhận. Thiếu tỷ giá không thay bằng 0.<br>Các khoản phát sinh cộng theo kỳ. Công nợ là số dư đến ngày kết thúc, gồm nợ trước kỳ chọn. Tổng thu gồm vận chuyển; tổng tiền hàng thu về đã trừ vận chuyển.</small>${accountingReceiptPrintHTML(orders,report)}</body></html>`;
}
export async function printAccountingReport(html){
 const popup=window.open('','_blank');if(!popup){window.alert('Cho phép mở cửa sổ mới để in báo cáo.');return}
 popup.document.write(html);popup.document.close();await popup.document.fonts.ready;popup.focus();popup.print();
}

// Each confirmed receipt appears once; shipping remains separate from net revenue.
export function accountingReceiptCSV(orders,report){
 const byId=new Map(orders.map(o=>[o.id,o]));
 const rows=report.rows.map(r=>{const o=byId.get(r.orderId),part=receiptPartition(approvalDate(o||{}),r.date);return {r,o,part}}).sort((a,b)=>a.part.localeCompare(b.part)||a.r.date.localeCompare(b.r.date)||a.r.code.localeCompare(b.r.code));
 return [['Loại thanh toán','Ma don','Sale','Ngày xác nhận thu','Ngày thực nhận','Tổng thu USD','Tiền hàng thu kỳ này USD','Tiền hàng thu ngoài kỳ USD','Phí vận chuyển thu hộ USD','Tổng thu VND','Tiền hàng thu kỳ này VND','Tiền hàng thu ngoài kỳ VND','Phí vận chuyển thu hộ VND','Chưa phân loại USD','Chưa phân loại VND','Tỷ giá khoản thu (VND/USD)'],...rows.map(({r,o,part})=>{
 const payment=o?.payments?.find(p=>p.id&&p.id===r.id);
 const known=v=>v??'Chưa có tỷ giá';
 return [part==='current'?'Thanh toán đơn hàng':part==='recovered'?'Tiền hàng thu ngoài kỳ':'Chưa đủ ngày duyệt để phân loại',r.code,o?.sale||'',r.date,r.receivedDate||payment?.receivedDate||'',r.paid,part==='current'?r.revenuePaid:0,part==='recovered'?r.revenuePaid:0,r.shippingPaid,known(r.paidVND),part==='current'?known(r.revenuePaidVND):0,part==='recovered'?known(r.revenuePaidVND):0,known(r.shippingPaidVND),part==='unclassified'?r.revenuePaid:0,part==='unclassified'?known(r.revenuePaidVND):0,r.exchangeRate??'Chưa có tỷ giá'];
 })].map(r=>r.map(csvCell).join(',')).join('\r\n');
}
export const priorAdjustmentLabel='Điều chỉnh phải thu của đơn kỳ trước';
export function priorOrderAdjustments(orders,{from,to}){
 const rows=[];
 for(const order of orders){
  const approved=approvalDate(order);
  if(!order.orderCode||!approved||approved>=from)continue;
  const snapshots=(order.history||[]).filter(event=>event.snapshot&&deliveryDate(event.time)>=from)
   .sort((a,b)=>a.time.localeCompare(b.time));
  for(const [index,event] of snapshots.entries()){
   const date=deliveryDate(event.time);
   if(date>to)break;
   const before=totals(event.snapshot).total;
   const after=totals(snapshots[index+1]?.snapshot??order).total;
   const change=round(after-before);
   if(change)rows.push({code:order.orderCode,date,before,after,change});
  }
 }
 return {rows,total:round(rows.reduce((sum,row)=>sum+row.change,0))};
}

export function accountingCollectionSummaryCSV(orders,report,period){
 const rows=accountingSummaryRows(orders,report,period),take=label=>rows.find(r=>r[0]===label);
 const openingRows=[];
 if(period?.from){
  const before=new Date(period.from+'T00:00:00Z');before.setUTCDate(before.getUTCDate()-1);
  const opening=receivablesAt(orders,before.toISOString().slice(0,10));
  for(const [key,label] of [['shippingDebt','Nợ vận chuyển đầu kỳ'],['otherDebt','Nợ đầu kỳ ngoài vận chuyển (gồm phí thanh toán nếu có)']]){
   openingRows.push([label,opening.debtMissing?'Chưa đủ dữ liệu':round(opening.debtRows.reduce((sum,r)=>sum+r[key],0)),'Chỉ theo dõi USD']);
  }
  openingRows.push([priorAdjustmentLabel,priorOrderAdjustments(orders,period).total,'Chỉ theo dõi USD']);
 }
 return [['Chỉ tiêu','USD','VND'],take('Tổng thu'),...openingRows,['1. Các đơn hàng','',''],take('Tiền hàng thu kỳ này'),take('Tổng thu phí vận chuyển'),['2. Tiền hàng thu ngoài kỳ','',''],take('Tiền hàng thu ngoài kỳ'),['Tổng tiền hàng thu về',report.revenuePaid,accountingCurrencies(orders,report,period).cash??'Chưa có tỷ giá'],...(report.unclassified?[['Tiền thu chưa đủ ngày duyệt để phân loại',report.unclassified,'Xem chi tiết khoản thu']]:[]),['Đối chiếu','Tổng thu = Tổng tiền hàng thu về + Phí vận chuyển thu hộ',report.unclassified?'Tổng tiền hàng thu về = Tiền hàng thu kỳ này + Tiền hàng thu ngoài kỳ + Tiền chưa phân loại':'Tổng tiền hàng thu về = Tiền hàng thu kỳ này + Tiền hàng thu ngoài kỳ'],...rows.filter(r=>!['Tổng thu','Tiền hàng thu kỳ này','Tổng thu phí vận chuyển','Tiền hàng thu ngoài kỳ','Tổng tiền hàng thu về'].includes(r[0]))].map(r=>r.map(csvCell).join(',')).join('\r\n');
}

function accountingReceiptPrintHTML(orders,report){
 const rows=parseReportCSV(accountingReceiptCSV(orders,report)).slice(1);
 return ['Thanh toán đơn hàng','Tiền hàng thu ngoài kỳ','Chưa đủ ngày duyệt để phân loại'].map(type=>{const group=rows.filter(r=>r[0]===type);if(!group.length)return '';
 return `<section style="break-before:page"><h2>${esc(type)}</h2><p>Ngày thu là ngày kế toán xác nhận. Phí vận chuyển được tách riêng, không cộng vào doanh thu.</p><table style="font-size:11px;table-layout:fixed"><thead><tr><th>Mã đơn / Sale</th><th>Ngày xác nhận / thực nhận</th><th>Tổng thu</th><th>Tiền hàng</th><th>Vận chuyển thu hộ</th></tr></thead><tbody>${group.map(r=>{const amount=(usd,vietnam)=>`${esc(money(Number(usd)))}<br><span>${esc(vietnam==='Chưa có tỷ giá'?vietnam:vnd(Number(vietnam)))}</span>`;const net=type==='Thanh toán đơn hàng'?[r[6],r[10]]:type==='Tiền hàng thu ngoài kỳ'?[r[7],r[11]]:[r[13],r[14]];return `<tr><td style="overflow-wrap:anywhere">${esc(r[1])}<br>${esc(r[2])}</td><td>${esc(r[3].split('-').reverse().join('/'))}<br>${esc(r[4]?r[4].split('-').reverse().join('/'):'Chưa ghi ngày thực nhận')}</td><td>${amount(r[5],r[9])}</td><td>${amount(...net)}</td><td>${amount(r[8],r[12])}</td></tr>`}).join('')}</tbody></table></section>`}).join('');
}
