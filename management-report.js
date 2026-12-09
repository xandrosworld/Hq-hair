import {approvalRate} from './approval-rate.js';
import {receiptReportDate} from './receipt-report-date.js';
function paymentRate(order,cutoff){
 const receipts=(order.payments||[]).filter(p=>p.confirmed&&p.amount>0&&receiptReportDate(p)&&receiptReportDate(p)<=cutoff);
 if(!receipts.length||receipts.some(p=>!(p.exchangeRate>0)))return null;
 return receipts.reduce((s,p)=>s+p.amount*p.exchangeRate,0)/receipts.reduce((s,p)=>s+Number(p.amount),0);
}
import {accountingPeriod} from './accounting-period.js';
import {receivablesAt} from './period-dashboard.js';
import {approvalDate} from './order-identity.js';
import {deliveryDate} from './delivery-days.js';
import {round,totals} from './shared.js';
import {validReportRange} from './report-range.js';

export function managementReport(orders,range,asOf){
 if(!validReportRange(range,asOf))throw Error('Khoảng ngày không hợp lệ');
 const {from,to}=range;
 const previous=new Date(Date.parse(from)-86400000).toISOString().slice(0,10);
 const detailGroups=[3,3,4,5].map(count=>Array.from({length:count},()=>[]));
 const dong=[[0,0,0],[0,0,0],[0,0,0,0],[0,0,0,0,0]];
 function convert(section,line,usd,rate,converted){
  const amount=usd===0?0:rate>0?(converted??Math.round(usd*rate)):null;
  if(amount===null)dong[section][line]=null;
  else if(dong[section][line]!==null)dong[section][line]+=amount;
  return amount;
 }
 function record(section,line,order,date,usd,rate,converted,receipt){
  const vnd=convert(section,line,usd,rate,converted);
  if(usd!==0||section===3)detailGroups[section][line].push({id:order.id,code:order.orderCode,customer:order.customerId,date,usd,vnd,receipt});
 }
 const customers=new Map();
 function customer(o){
  const key=o.customerId||'Chưa xác định';
  if(!customers.has(key))customers.set(key,{key,opening:0,charges:0,paid:0,closing:0});
  return customers.get(key);
 }
 const byId=new Map(orders.map(o=>[o.id,o]));
 const cash=accountingPeriod(orders,range,asOf);
 let gross=0,discount=0,freight=0,oldCash=0,newCash=0,openingGoods=0,booked=0,oldDelivery=0,newDelivery=0,closingGoods=0,missing=cash.undated;
 for(const o of orders){
  const day=approvalDate(o);
  if(!o.orderCode||!day||day>to)continue;
  const history=(o.history||[]).filter(h=>h.snapshot).sort((a,b)=>a.time.localeCompare(b.time));
  const at=cutoff=>({...o,...history.find(h=>deliveryDate(h.time)>cutoff)?.snapshot});
  const value=at(day),t=totals(value);
  const received=deliveryDate(o.receivedAt||o.customerFeedback?.time||(o.history||[]).find(h=>h.title==='Đã nhận')?.time);
  const cancelled=deliveryDate(o.cancelledAt);
  const activeAt=cutoff=>day<=cutoff&&(!cancelled||cancelled>cutoff);
  if(day>=from){
   const rate=approvalRate({...value,payments:(value.payments||[]).filter(p=>receiptReportDate(p)&&receiptReportDate(p)<=day)});
   record(0,0,o,day,t.base+t.extra,rate);
   record(0,1,o,day,Number(value.discount)||0,rate);
   record(0,2,o,day,Number(value.shippingFee)||0,rate);
   record(2,1,o,day,t.total,rate);
   record(3,1,o,day,t.revenue,rate);
   gross+=t.base+t.extra;discount+=Number(value.discount)||0;freight+=Number(value.shippingFee)||0;
   booked+=t.revenue;customer(o).charges+=t.total;
  }
  if(!received&&o.stage>=9&&!cancelled){missing++;continue}
  if(activeAt(previous)&&(!received||received>previous)){const usd=totals(at(previous)).revenue;openingGoods+=usd;record(3,0,o,day,usd,paymentRate(o,previous));}
  if(activeAt(to)&&(!received||received>to)){const usd=totals(at(to)).revenue;closingGoods+=usd;record(3,4,o,day,usd,paymentRate(o,to));}
  if(received>=from&&received<=to&&activeAt(received)){
   const delivered=totals(at(received)).revenue;
   record(3,day<from?2:3,o,received,delivered,o.customerFeedback?.exchangeRate);
   if(day<from)oldDelivery+=delivered;else newDelivery+=delivered;
  }
 }
 for(const row of cash.rows){
  const o=byId.get(row.orderId),day=approvalDate(o);
  const receipt=row.id&&o.payments?.find(p=>p.id===row.id)?.reference;
  if(day&&day<=to)record(1,day<from?0:1,o,row.date,row.revenuePaid,row.exchangeRate,row.revenuePaidVND,receipt);
  record(1,2,o,row.date,row.shippingPaid,row.exchangeRate,undefined,receipt);
  record(2,2,o,row.date,row.paid,row.exchangeRate,undefined,receipt);
  customer(o).paid+=row.paid;
  if(day&&day<from)oldCash+=row.revenuePaid;else if(day&&day<=to)newCash+=row.revenuePaid;else missing++;
 }
 const opening=receivablesAt(orders,previous,asOf),closing=receivablesAt(orders,to,asOf);
 for(const [field,balance] of [['opening',opening],['closing',closing]])
  for(const row of balance.debtRows){const o=byId.get(row.id);customer(o)[field]+=row.debt;record(2,field==='opening'?0:3,o,row.date,row.debt,paymentRate(o,row.date));}
 const rows=[...customers.values()];
 const sections=[[gross,discount,freight],[oldCash,newCash,cash.shippingPaid],[opening.debt,rows.reduce((sum,c)=>sum+c.charges,0),cash.paid,closing.debt],[openingGoods,booked,oldDelivery,newDelivery,closingGoods]];
 return {details:detailGroups[3],detailGroups,dong,sections:sections.map(section=>section.map(n=>n===null?null:round(n))),rows,missing:missing+opening.debtMissing+closing.debtMissing};
}
