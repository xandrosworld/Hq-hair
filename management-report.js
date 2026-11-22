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
   gross+=t.base+t.extra;discount+=Number(value.discount)||0;freight+=Number(value.shippingFee)||0;
   booked+=t.revenue;customer(o).charges+=t.total;
  }
  if(!received&&o.stage>=9&&!cancelled){missing++;continue}
  if(activeAt(previous)&&(!received||received>previous))openingGoods+=totals(at(previous)).revenue;
  if(activeAt(to)&&(!received||received>to))closingGoods+=totals(at(to)).revenue;
  if(received>=from&&received<=to&&activeAt(received)){
   const delivered=totals(at(received)).revenue;
   if(day<from)oldDelivery+=delivered;else newDelivery+=delivered;
  }
 }
 for(const row of cash.rows){
  const o=byId.get(row.orderId),day=approvalDate(o);
  customer(o).paid+=row.paid;
  if(day&&day<from)oldCash+=row.revenuePaid;else if(day&&day<=to)newCash+=row.revenuePaid;else missing++;
 }
 const opening=receivablesAt(orders,previous,asOf),closing=receivablesAt(orders,to,asOf);
 for(const [field,balance] of [['opening',opening],['closing',closing]])
  for(const row of balance.debtRows)customer(byId.get(row.id))[field]+=row.debt;
 const rows=[...customers.values()];
 const sections=[[gross,discount,freight],[oldCash,newCash,cash.shippingPaid],[opening.debt,rows.reduce((sum,c)=>sum+c.charges,0),cash.paid,closing.debt],[openingGoods,booked,oldDelivery,newDelivery,closingGoods]];
 return {sections:sections.map(section=>section.map(n=>n===null?null:round(n))),rows,missing:missing+opening.debtMissing+closing.debtMissing};
}
