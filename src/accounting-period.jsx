import {AccountingDetails} from './accounting-details.jsx';
import {accountingCurrencies} from '../accounting-currencies.js';
import {priorOrderAdjustments,priorAdjustmentLabel,accountingMetrics,accountingReceiptCSV,accountingCollectionSummaryCSV,accountingPrintHTML,printAccountingReport} from '../accounting-export.js';
import {downloadReportExcel} from '../report-workbook.js';
import {ReportRangeSelect,defaultReportRange} from './report-range-select.jsx';
import React,{useState} from 'react';
import {csvCell} from '../reporting.js';
import {saleKey} from '../accounting-sales.js';
import {periodDashboard,periodDashboardCSV} from '../period-dashboard.js';
import {availableYears} from '../reporting.js';
import {ReportPeriodSelect} from './report-period-select.jsx';
import {PeriodKpis} from './period-kpis.jsx';
import {money,today} from '../shared.js';
import {vnd} from '../receipt-fx.js';
export function AccountingPeriod({orders}){
 const [period,setPeriod]=useState(defaultReportRange),[sale,setSale]=useState('');
 const groups=new Map();for(const o of orders){const key=saleKey(o);if(!groups.has(key))groups.set(key,{key,name:o.sale||'Chưa xác định',orders:[]});groups.get(key).orders.push(o)}
 const sales=[...groups.values()].map(s=>({...s,...periodDashboard(s.orders,period)})).sort((a,b)=>a.name.localeCompare(b.name,'vi'));
 const selected=orders.filter(o=>!sale||saleKey(o)===sale),report=periodDashboard(selected,period);
 const adjustments=priorOrderAdjustments(selected,period);
 const visibleSales=sales.filter(s=>!sale||s.key===sale);
 const download=()=>downloadReportExcel(accountingReceiptCSV(selected,report),'HQ-Hair-ke-toan-theo-ky.xlsx',accountingCollectionSummaryCSV(selected,report,period),period);
 const exportSales=()=>{
  const headers=['Phụ trách',...accountingMetrics.flatMap(([key,,label])=>key==='debt'?[label+' USD']:[label+' USD',label+' VND'])];
  const rows=visibleSales.map(s=>{
   const rates=accountingCurrencies(s.orders,s,period);
   return [s.name,...accountingMetrics.flatMap(([key,usd])=>key==='debt'?[s[usd]??'—']:[s[usd]??'—',rates[key]??'Chưa có tỷ giá'])];
  });
  const csv=[headers,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n');
  return downloadReportExcel(csv,'HQ-Hair-bao-cao-theo-sale.xlsx',null,{...period,title:'Báo cáo theo Sale'});
 };
 const exportDebt=()=>{
  const byId=new Map(selected.map(o=>[o.id,o]));
  const rows=[['Mã đơn','Sale','Mã khách','Nợ ngoài vận chuyển USD','Nợ vận chuyển USD','Công nợ USD'],...report.debtRows.map(r=>{
   const o=byId.get(r.id);return [r.code,o?.sale||'',o?.customerId||'',r.otherDebt,r.shippingDebt,r.debt];
  }),['Tổng cộng','','','','',report.debt??'Chưa đủ dữ liệu']];
  return downloadReportExcel(rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'HQ-Hair-cong-no-'+report.cutoff+'.xlsx',null,{...period,title:'Công nợ đến '+report.cutoff});
 };
 const show=v=>v===null?'—':money(v);
 return <section className="panel panel-body accounting-period"><div className="accounting-report-heading"><h2>Báo cáo theo ngày duyệt / xác nhận thu</h2><button className="btn" onClick={()=>printAccountingReport(accountingPrintHTML(selected,report,period,sales.find(s=>s.key===sale)?.name))}>In / Lưu PDF</button><button className="btn" onClick={download}>Xuất Excel theo kỳ</button><button className="btn" onClick={exportDebt}>Xuất công nợ cuối kỳ</button></div>
 <div className="filters accounting-report-filters"><label>Sale<select aria-label="Sale báo cáo" value={sale} onChange={e=>setSale(e.target.value)}><option value="">Toàn bộ Sale</option>{sales.map(s=><option key={s.key} value={s.key}>{s.name}</option>)}</select></label><ReportRangeSelect value={period} onChange={setPeriod}/></div>
 <PeriodKpis orders={selected} period={period} accounting/>
 <details className="panel panel-body"><summary>{priorAdjustmentLabel} · {money(adjustments.total)}</summary>
 {adjustments.rows.length?<div className="table-scroll"><table><thead><tr><th>Mã đơn</th><th>Ngày điều chỉnh</th><th>Trước điều chỉnh (USD)</th><th>Sau điều chỉnh (USD)</th><th>Chênh lệch (USD)</th></tr></thead><tbody>
 {adjustments.rows.map((row,index)=><tr key={index}><td>{row.code}</td><td>{row.date.split('-').reverse().join('/')}</td><td>{money(row.before)}</td><td>{money(row.after)}</td><td>{money(row.change)}</td></tr>)}
 </tbody></table></div>:<p>Không có điều chỉnh trong kỳ đã chọn.</p>}</details>
 <p>Tiền đã thu quy đổi theo tỷ giá từng khoản. Khoản thiếu tỷ giá hiển thị “Chưa có tỷ giá”; công nợ chỉ hiển thị USD.</p>
 <p>Thực thu và thu hồi công nợ phân loại theo từng tháng rồi cộng lại. Công nợ lấy số dư cuối tháng kết thúc, không cộng số dư các tháng; tháng hiện tại tính đến hôm nay. Doanh thu theo ngày kế toán duyệt. Dòng tiền theo ngày kế toán xác nhận, trừ vận chuyển phân bổ qua các đợt thu. Ngày gửi và ngày thực nhận chỉ dùng đối chiếu, không quyết định kỳ báo cáo. Công nợ cuối kỳ dùng các khoản đã xác nhận có ngày kế toán xác nhận đến cuối kỳ; khoản được điều chỉnh dùng dữ liệu đã sửa.</p>
 {report.undated>0&&<p role="status">Có {report.undated} mục thiếu ngày, chưa đưa vào thống kê theo kỳ.</p>}
 <h3>Báo cáo theo Sale</h3><button className="btn" onClick={exportSales}>Xuất Excel báo cáo theo Sale</button><div className="table-scroll"><table><thead><tr><th>Phụ trách</th>{accountingMetrics.map(([key,,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{visibleSales.map(s=>{const rates=accountingCurrencies(s.orders,s,period);return <tr key={s.key}><td><button className="order-link" onClick={()=>setSale(s.key)}>{s.name}</button></td>{accountingMetrics.map(([key,usd])=><td key={key}>{show(s[usd])}{key!=='debt'&&<small>{vnd(rates[key])}</small>}</td>)}</tr>})}</tbody></table></div>
 <AccountingDetails orders={selected} report={report} period={period}/></section>;
}
