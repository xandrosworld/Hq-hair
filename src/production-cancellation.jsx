import React from 'react';
export function ProductionCancellation({order,user,busy,onAction}){
 if(![3,4].includes(order.stage)||order.cancelledAt)return null;
 const pending=order.productionCancellation,owner=user.id===order.ownerId&&['sale','sales_lead'].includes(user.role);
 const send=(action,text)=>onAction(order.id,action,{text});
 if(!pending)return owner?<button className="btn" disabled={busy} onClick={()=>{const reason=window.prompt('Lý do khách yêu cầu hủy đơn')?.trim();if(reason)send('request-production-cancel',reason)}}>Yêu cầu hủy đơn sản xuất</button>:null;
 return <section className="panel panel-body"><h3>Yêu cầu hủy đơn sản xuất</h3><p>{pending.reason}</p><p>{pending.factoryAt?'Xưởng đã dừng. Kế toán kiểm tra tiền đã nhận và xử lý hủy mất cọc nếu đủ điều kiện.':'Chờ Xưởng xác nhận dừng sản xuất.'}</p>{user.role==='factory'&&!pending.factoryAt&&<button className="btn" disabled={busy} onClick={()=>send('confirm-production-stop')}>Xác nhận dừng sản xuất</button>}<button className="btn" disabled={busy} onClick={()=>send('dismiss-production-cancel')}>{owner?'Rút yêu cầu hủy':'Đóng yêu cầu hủy'}</button></section>
}
