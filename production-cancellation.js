export function productionCancellation(order,user,action,body,event){
 if(!['request-production-cancel','confirm-production-stop','dismiss-production-cancel'].includes(action))return false;
 const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
 const owner=['sale','sales_lead'].includes(user.role)&&order.ownerId===user.id;
 const pending=order.productionCancellation;
 if(![3,4].includes(order.stage)||order.cancelledAt||order.contentLockedAt)fail('Đơn phải đang chờ Xưởng hoặc đang sản xuất.');
 const now=new Date().toISOString();
 if(action==='request-production-cancel'){
  if(!owner)fail('Chỉ Sale phụ trách được gửi yêu cầu hủy.',403);
  if(pending)fail('Đơn đã có yêu cầu hủy.');
  const reason=String(body.text||'').trim().slice(0,1000);if(!reason)fail('Nhập lý do khách hủy.');
  order.productionCancellation={reason,by:user.id,time:now};event('Sale yêu cầu hủy đơn',reason);
 }else if(action==='confirm-production-stop'){
  if(user.role!=='factory')fail('Chỉ Xưởng được xác nhận dừng.',403);
  if(!pending||pending.factoryAt)fail('Yêu cầu đã thay đổi.');
  pending.factoryAt=now;pending.factoryBy=user.id;
  order.production={...order.production,status:'paused',recordedAt:order.production?.recordedAt||now,time:now,by:user.id,name:user.name,note:pending.reason};
  order.stage=4;event('Xưởng xác nhận dừng theo yêu cầu hủy',pending.reason);
 }else{
  if(!owner&&!['factory','accounting','manager'].includes(user.role))fail('Không có quyền xử lý yêu cầu.',403);
  if(!pending)fail('Đơn chưa có yêu cầu hủy.');
  delete order.productionCancellation;event('Đóng yêu cầu hủy đơn',pending.reason);
 }
 return true;
}
