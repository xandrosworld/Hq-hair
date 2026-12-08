import React,{useState} from 'react';
import {ProductEditorTable,ProductReadTable} from './product-table.jsx';
import {contentLocked} from '../order-workflow.js';

import {ProductionCancellation} from './production-cancellation.jsx';
export function ProductEditRequest(props){return <><ProductionCancellation {...props}/><ProductRevision {...props}/></>}
function ProductRevision({order,user,products=[],busy,onAction}){
 const [items,setItems]=useState(()=>structuredClone(order.items));
 if(!order.editRequested||order.stage<3||order.cancelledAt||contentLocked(order))return null;
 const status=order.productEdit?.status;
 const owner=user.id===order.ownerId&&['sale','sales_lead'].includes(user.role);
 const reviewer=['accounting','manager'].includes(user.role);
 const send=(action,extra={})=>onAction(order.id,action,extra);
 const reason=order.history?.filter(h=>h.title==='Yêu cầu chỉnh sửa').at(-1)?.note;
 return <section className="panel panel-body"><h3>Yêu cầu sửa sản phẩm</h3>{reason&&<p>{reason}</p>}
 {!status&&<><p>Chờ Kế toán, Quản trị hoặc Xưởng cấp quyền.</p>{(reviewer||user.role==='factory')&&<button className="btn primary" disabled={busy} onClick={()=>send('approve-product-edit')}>Duyệt yêu cầu chỉnh sửa</button>}</>}
 {status==='editing'&&(owner?<fieldset disabled={busy}><legend>Sửa sản phẩm để gửi kiểm tra</legend>{[['base','Sản phẩm gốc'],['extra','Sản phẩm thêm'],['gift','Quà tặng']].map(([kind,label])=><div key={kind}><h4>{label}</h4><ProductEditorTable items={items} products={products} kind={kind} onChange={setItems}/><button className="btn" onClick={()=>setItems([...items,{kind,name:'',unit:kind==='base'?'Gram':'Piece',qty:kind==='base'?100:1,priceBasis:kind==='base'?'100g':'unit',price:0}])}>Thêm {label.toLowerCase()}</button></div>)}<button className="btn primary" onClick={()=>send('submit-product-edit',{items})}>Gửi yêu cầu kiểm tra</button></fieldset>:<p>Đã cấp quyền, chờ Sale gửi nội dung để kiểm tra.</p>)}
 {status==='review'&&<><p>Sale đã gửi sản phẩm đề xuất. Chờ Quản trị hoặc Kế toán duyệt hoàn thành.</p>{reviewer&&<><h4>Sản phẩm hiện tại</h4><ProductReadTable items={order.items}/><h4>Sản phẩm đề xuất</h4><ProductReadTable items={order.productEdit.items}/><button className="btn primary" disabled={busy} onClick={()=>send('complete-product-edit')}>Duyệt hoàn thành</button></>}</>}
 {(owner||reviewer)&&<button type="button" className="btn" disabled={busy} onClick={()=>{if(window.confirm('Đóng yêu cầu sửa và giữ nguyên sản phẩm hiện tại của đơn?'))send('cancel-product-edit')}}>{owner?'Rút yêu cầu sửa':'Từ chối yêu cầu sửa'}</button>}
 </section>;
}
