import React from 'react';
import {approvalDate,orderLabel} from '../order-identity.js';
import {status,today} from '../shared.js';
import {csvCell} from '../reporting.js';
import {downloadReportExcel} from '../report-workbook.js';
import {printAccountingReport} from '../accounting-export.js';

export function HistoryExport({orders,period}){
 const title='Lịch sử đơn hàng',caption=period+' · Ngày xuất '+today();
 const rows=()=>[['Mã đơn','Phụ trách','Ngày đặt','Ngày duyệt','Trạng thái'],...orders.map(o=>[orderLabel(o),o.sale||'',o.date||'',approvalDate(o),status(o)])];
 const excel=()=>downloadReportExcel(rows().map(row=>row.map(csvCell).join(',')).join('\r\n'),'HQ-Hair-lich-su-don.xlsx',null,{title,caption});
 const print=()=>{
  const escape=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const [header,...body]=rows();
  const cells=(row,tag)=>'<tr>'+row.map(v=>'<'+tag+'>'+escape(v)+'</'+tag+'>').join('')+'</tr>';
  return printAccountingReport('<!doctype html><meta charset="utf-8"><title>'+title+'</title><style>body{font:13px Arial}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:6px;text-align:left}tr{break-inside:avoid}</style><h1>'+title+'</h1><p>'+escape(caption)+' · '+orders.length+' đơn</p><table><thead>'+cells(header,'th')+'</thead><tbody>'+body.map(r=>cells(r,'td')).join('')+'</tbody></table>');
 };
 return <div className="actions"><button type="button" className="btn" onClick={excel}>Xuất Excel lịch sử</button><button type="button" className="btn" onClick={print}>In / Lưu PDF lịch sử</button></div>;
}
