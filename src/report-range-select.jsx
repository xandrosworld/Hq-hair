import React,{useState} from 'react';
import {DateInput} from './date-input.jsx';
import {today} from '../shared.js';
import {validReportRange,monthReportRange} from '../report-range.js';
export const defaultReportRange=()=>monthReportRange(today().slice(0,7),today().slice(0,7),today());
export function ReportRangeSelect({value,onChange}){
 const [daily,setDaily]=useState(!value.monthly);
 const format=(range,days)=>({from:days?range.from:range.from.slice(0,7),to:days?range.to:range.to.slice(0,7)});
 const [draft,setDraft]=useState(()=>format(value,daily));
 const resolve=(input,days)=>days?(validReportRange(input,today())?input:null):monthReportRange(input.from,input.to,today());
 const update=(input,days)=>{setDraft(input);const next=resolve(input,days);if(next)onChange(next)};
 const unit=daily?'ngày':'tháng';
 return <div className="period-filter report-range-filter"><label>Lọc theo<select value={daily?'day':'month'} onChange={e=>{const days=e.target.value==='day';setDaily(days);update(format(value,days),days)}}><option value="month">Tháng</option><option value="day">Ngày</option></select></label>{[['from','Từ'],['to','Đến']].map(([key,label])=><label key={key+unit}>{label} {unit}<DateInput type={daily?'date':'month'} aria-label={'Báo cáo '+label.toLowerCase()+' '+unit} max={daily?today():today().slice(0,7)} value={draft[key]} onChange={e=>update({...draft,[key]:e.target.value},daily)}/></label>)}{!resolve(draft,daily)&&<span role="alert">Khoảng đã chọn chưa hợp lệ. Báo cáo đang hiển thị kỳ hợp lệ trước đó.</span>}</div>;
}
