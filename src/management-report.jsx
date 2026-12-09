import React,{useState} from 'react';
import {managementReport} from '../management-report.js';
import {vnd} from '../receipt-fx.js';
import {today,money} from '../shared.js';
import {DateInput} from './date-input.jsx';
import {validReportRange} from '../report-range.js';
import {managementWorkbook,customerDebtRows,sections,debtColumns} from '../management-workbook.js';
import {downloadWorkbook} from '../report-workbook.js';
import {AccountingPeriod} from './accounting-period.jsx';

function CustomerDebtTable({rows,range,report}){
 const title='Chi tiết công nợ theo khách hàng';
 function exportExcel(){
  return downloadWorkbook(managementWorkbook(report,rows,range,true),`HQ-Hair-cong-no-khach-hang-${range.from}_${range.to}.xlsx`);
 }
 return <details><summary>{title}</summary>
  <button type="button" className="btn" onClick={exportExcel}>Xuất Excel công nợ theo khách hàng</button>
  <div className="table-scroll"><table><thead><tr><th>Khách hàng</th>{debtColumns.map(label=><th key={label}>{label}</th>)}</tr></thead>
   <tbody>{rows.map(([customer,...values],i)=><tr key={report.rows[i].key}><td>{customer}</td>{values.map((v,j)=><td key={debtColumns[j]}>{v===null?'—':money(v)}</td>)}</tr>)}</tbody>
  </table></div>
 </details>;
}
export function ManagementReport({orders,customers=[]}){
 const now=today(),[from,setFrom]=useState(now.slice(0,7)+'-01'),[to,setTo]=useState(now);
 const range={from,to},report=validReportRange(range,now)?managementReport(orders,range,now):null;
 const names=new Map(customers.map(c=>[c.id,c.name||c.company]));
 const rows=report?customerDebtRows(report,names):[];
 return <><section className="panel panel-body"><h2>Báo cáo quản trị</h2>{report&&<button type="button" className="btn" onClick={()=>downloadWorkbook(managementWorkbook(report,rows,range),`HQ-Hair-bao-cao-quan-tri-${from}_${to}.xlsx`)}>Xuất Excel báo cáo quản trị</button>}<div className="filters"><label>Từ ngày<DateInput type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Đến ngày<DateInput type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
 {!report?<p role="alert">Chọn đủ hai ngày theo thứ tự, đến tối đa hôm nay.</p>:<><p>Đơn hàng theo ngày kế toán duyệt. Tiền thu theo ngày xác nhận từng khoản. Doanh thu ghi nhận khi hệ thống xác nhận khách đã nhận hàng. Hiển thị USD và VND. Khoản còn phải giao và công nợ dùng tỷ giá bình quân theo số USD thực nhận đến ngày chốt. Hàng đã giao dùng tỷ giá tại lúc xác nhận khách nhận.</p>
 {report.missing>0&&<p role="status">Một số đơn thiếu lịch sử hoặc ngày xác nhận. Số liệu liên quan có thể chưa đầy đủ.</p>}
 {sections.map(([title,...labels],i)=><section key={title}><h3>{i+1}. {title}</h3><table><tbody>{labels.map((label,j)=><tr key={label}><th scope="row" style={{textAlign:'left'}}>{i===3?<details><summary>{i+1}.{j+1} {label}</summary>{report.details[j].length?<div className="table-scroll"><table><thead><tr><th>Đơn hàng</th><th>{j===2||j===3?'Ngày khách nhận':'Ngày duyệt'}</th><th>USD</th><th>VND</th></tr></thead><tbody>{report.details[j].map(r=><tr key={r.id}><td>{r.code}</td><td>{r.date.split('-').reverse().join('/')}</td><td>{money(r.usd)}</td><td>{vnd(r.vnd)}</td></tr>)}</tbody></table></div>:<p>Không có đơn trong mục này.</p>}</details>:<>{i+1}.{j+1} {label}</>}</th><td style={{textAlign:'right'}}>{report.sections[i][j]===null?'—':money(report.sections[i][j])}{report.sections[i][j]!==null&&<small>{vnd(report.dong[i][j])}</small>}</td></tr>)}</tbody></table>{i===2&&<CustomerDebtTable report={report} rows={rows} range={range}/>}</section>)}</>}</section><details><summary>Báo cáo thu tiền và xuất chứng từ theo kỳ</summary><AccountingPeriod orders={orders}/></details></>;
}
