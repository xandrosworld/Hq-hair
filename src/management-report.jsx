import React,{useState} from 'react';
import {managementReport} from '../management-report.js';
import {vnd} from '../receipt-fx.js';
import {today,money} from '../shared.js';
import {DateInput} from './date-input.jsx';
import {validReportRange} from '../report-range.js';
import {AccountingPeriod} from './accounting-period.jsx';

const sections=[
 ['Thông tin đơn hàng','Giá trị đặt hàng trong kỳ (trước chiết khấu)','Giá trị chiết khấu','Phí vận chuyển thu hộ'],
 ['Thông tin tiền thu vào','Tiền hàng thu từ đơn kỳ trước','Tiền hàng thu từ đơn kỳ này','Phí vận chuyển đã thu hộ'],
 ['Công nợ','Công nợ đầu kỳ','Phải thu phát sinh trong kỳ','Thu tiền trong kỳ','Công nợ cuối kỳ'],
 ['Tình hình thực hiện đơn hàng','Giá trị còn phải giao đầu kỳ','Giá trị đơn hàng chốt trong kỳ','Doanh thu từ đơn kỳ trước giao trong kỳ','Doanh thu từ đơn kỳ này giao trong kỳ','Giá trị còn phải giao cuối kỳ']
];
export function ManagementReport({orders,customers=[]}){
 const now=today(),[from,setFrom]=useState(now.slice(0,7)+'-01'),[to,setTo]=useState(now);
 const range={from,to},report=validReportRange(range,now)?managementReport(orders,range,now):null;
 const names=new Map(customers.map(c=>[c.id,c.name||c.company]));
 return <><section className="panel panel-body"><h2>Báo cáo quản trị</h2><div className="filters"><label>Từ ngày<DateInput type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Đến ngày<DateInput type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
 {!report?<p role="alert">Chọn đủ hai ngày theo thứ tự, đến tối đa hôm nay.</p>:<><p>Đơn hàng theo ngày kế toán duyệt. Tiền thu theo ngày xác nhận từng khoản. Doanh thu ghi nhận khi hệ thống xác nhận khách đã nhận hàng. Hiển thị USD và VND. Khoản còn phải giao và công nợ dùng tỷ giá bình quân theo số USD thực nhận đến ngày chốt. Hàng đã giao dùng tỷ giá tại lúc xác nhận khách nhận.</p>
 {report.missing>0&&<p role="status">Một số đơn thiếu lịch sử hoặc ngày xác nhận. Số liệu liên quan có thể chưa đầy đủ.</p>}
 {sections.map(([title,...labels],i)=><section key={title}><h3>{i+1}. {title}</h3><table><tbody>{labels.map((label,j)=><tr key={label}><th scope="row" style={{textAlign:'left'}}>{i===3?<details><summary>{i+1}.{j+1} {label}</summary>{report.details[j].length?<div className="table-scroll"><table><thead><tr><th>Đơn hàng</th><th>{j===2||j===3?'Ngày khách nhận':'Ngày duyệt'}</th><th>USD</th><th>VND</th></tr></thead><tbody>{report.details[j].map(r=><tr key={r.id}><td>{r.code}</td><td>{r.date.split('-').reverse().join('/')}</td><td>{money(r.usd)}</td><td>{vnd(r.vnd)}</td></tr>)}</tbody></table></div>:<p>Không có đơn trong mục này.</p>}</details>:<>{i+1}.{j+1} {label}</>}</th><td style={{textAlign:'right'}}>{report.sections[i][j]===null?'—':money(report.sections[i][j])}{report.sections[i][j]!==null&&<small>{vnd(report.dong[i][j])}</small>}</td></tr>)}</tbody></table>{i===2&&<details><summary>Chi tiết công nợ theo khách hàng</summary><div className="table-scroll"><table><thead><tr>{['Khách hàng','Đầu kỳ','Phát sinh','Thu trong kỳ','Cuối kỳ'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{report.rows.map(c=><tr key={c.key}><td>{names.get(c.key)} {c.key}</td>{['opening','charges','paid','closing'].map(k=><td key={k}>{report.missing&&['opening','closing'].includes(k)&&report.sections[2][k==='opening'?0:3]===null?'—':money(c[k])}</td>)}</tr>)}</tbody></table></div></details>}</section>)}</>}</section><details><summary>Báo cáo thu tiền và xuất chứng từ theo kỳ</summary><AccountingPeriod orders={orders}/></details></>;
}
