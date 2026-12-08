import React,{useState} from 'react';
import {catalogFields,catalogValues} from '../order-catalog.js';
import {workspaceAPI} from './workspace-access.jsx';
export function OrderCatalog({data,setData,run,busy}){
 const [field,setField]=useState('name'),[name,setName]=useState(''),[selected,setSelected]=useState('');
 const values=catalogValues(data,field,[],true);
 const hidden=data.orderCatalog?.[field]?.some(r=>r.value===selected&&!r.active);
 const save=(value,active)=>run(async()=>{setData(await workspaceAPI('/pricing/order-catalog',{field,value,active,version:data.version}));setName('');setSelected('');window.dispatchEvent(new Event('hair-textures-changed'))});
 return <details className="panel panel-body"><summary>Quản lý lựa chọn khi lên đơn</summary><div className="filters"><label>Danh mục<select value={field} onChange={e=>{setField(e.target.value);setSelected('');setName('')}}>{Object.entries(catalogFields).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label><label>Giá trị mới<input value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label><button className="btn" disabled={busy||!name.trim()} onClick={()=>save(name,true)}>Thêm</button><label>Lựa chọn hiện có<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Chọn…</option>{values.map(v=><option key={v}>{v}</option>)}</select></label><button className="btn" disabled={busy||!selected} onClick={()=>save(selected,!!hidden)}>{hidden?'Mở bán lại':'Ngừng bán'}</button></div></details>
}
