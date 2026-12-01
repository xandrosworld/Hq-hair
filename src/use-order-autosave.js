import {draftStorage} from './draft-storage.js';
import {useEffect,useRef,useState} from 'react';
export function useOrderAutosave({order,value,setValue,api,userId,enabled,onUpdate}){
 const current=useRef(value),identity=useRef({id:order.id,version:order.version}),saved=useRef(order._restoredLocal?'':JSON.stringify(order)),task=useRef(null),alive=useRef(true),blocked=useRef(false);
 const [status,setStatus]=useState(''),[working,setWorking]=useState(false);
 current.current=value;
 const base=useRef({local:order,remote:order});
 const key=o=>`hq-draft:${userId||'demo'}:${o.customerId}`;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 async function flush(){
  if(!enabled||!current.current.customerId)return current.current;
  if(task.current){await task.current;return flush()}
  if(blocked.current)throw blocked.current;
  const snapshot={...current.current,...Object.fromEntries(Object.entries(identity.current).filter(([,v])=>v!==undefined))};
  if(saved.current===JSON.stringify(current.current))return snapshot;
  if(alive.current){setWorking(true);setStatus('Đang tự lưu…')}
  const promise=(async()=>{
   try{
    const response=await api('/orders',{...snapshot,submit:false,autosave:true}),next=response.state.orders.find(o=>o.id===response.id);
    base.current={local:snapshot,remote:next};
    identity.current={id:next.id,version:next.version};
    const merged={...current.current,...identity.current,draftCode:next.draftCode};current.current=merged;
    if(alive.current){setValue(merged);onUpdate(response.state);setStatus('Đã tự lưu')}
    if(JSON.stringify({...snapshot,id:undefined,version:undefined,draftCode:undefined})===JSON.stringify({...merged,id:undefined,version:undefined,draftCode:undefined})){saved.current=JSON.stringify(merged);try{draftStorage.removeItem(key(snapshot))}catch{}}
    else try{draftStorage.setItem(key(merged),JSON.stringify(merged))}catch{}
    return merged;
   }catch(e){if(e.status===409)blocked.current=e;if(alive.current)setStatus('Chưa lưu lên hệ thống: '+e.message);throw e}
   finally{task.current=null;if(alive.current)setWorking(false)}
  })();task.current=promise;return promise;
 }
 useEffect(()=>{
  if(!enabled||!value.customerId||saved.current===JSON.stringify(value))return;
  try{draftStorage.setItem(key(value),JSON.stringify(value))}catch{}
  const timer=setTimeout(()=>flush().catch(()=>{}),700);return()=>clearTimeout(timer);
 },[value,enabled]);
 async function reconcile(){
  const state=await api('/state');
  const local=current.current;
  const latest=identity.current.id?state.orders.find(o=>o.id===identity.current.id):state.orders.find(o=>o.customerId===local.customerId&&!o.cancelledAt&&o.stage===0);
  if(!latest||latest.stage!==0||latest.cancelledAt)throw Error('Bản nháp đã được gửi duyệt hoặc đã đóng. Kiểm tra danh sách đơn của khách trước khi tạo tiếp.');
  const merged={...latest};
  const labels={date:'Ngày đặt',due:'Ngày giao',paymentDue:'Hạn thanh toán',recipient:'Người nhận',phone:'Điện thoại',email:'Email',address:'Địa chỉ',country:'Quốc gia',carrier:'Đơn vị vận chuyển',service:'Dịch vụ',tracking:'Mã vận đơn',note:'Ghi chú',discount:'Giảm giá',shippingFee:'Phí vận chuyển',paymentFee:'Phí thanh toán',items:'Sản phẩm',payments:'Chứng từ'};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const [field,label] of Object.entries(labels)){
   if(same(local[field],base.current.local[field]))continue;
   if(!same(latest[field],base.current.remote[field])&&!same(local[field],latest[field])&&!window.confirm(label+' đã thay đổi ở nơi khác. Chọn OK để dùng phần bạn vừa nhập, hoặc Hủy để dùng phần đã lưu trên CRM.'))continue;
   merged[field]=local[field];
  }
  base.current={local:latest,remote:latest};identity.current={id:latest.id,version:latest.version};
  saved.current=JSON.stringify(latest);blocked.current=false;current.current=merged;
  setValue(merged);onUpdate(state);setStatus('Đã đồng bộ bản nháp. Kiểm tra lại trước khi gửi duyệt.');
 }
 return {flush,reconcile,status,working,clear:()=>{try{if(current.current.customerId)draftStorage.removeItem(key(current.current))}catch{}},pending:enabled&&saved.current!==JSON.stringify(value)};
}
