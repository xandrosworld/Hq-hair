import {hairProductName,priceHairFields} from './hair-classification.js';

export const catalogFields={name:'Loại tóc nối',origin:'Nguồn tóc',lengthCm:'Chiều dài (cm)',segment:'Phân khúc tóc'};
export function catalogValues(data,field,extras=[],includeHidden=false){
 const rows=data?.prices||[],overrides=data?.orderCatalog?.[field]||[];
 const defaults={name:['Nano Ring'],origin:['Raw Hair','Baby Hair'],segment:['Super Double Drawn','Basic','Premium'],lengthCm:Array.from({length:14},(_,i)=>25+i*5)};
 const fromPrices=rows.map(p=>field==='lengthCm'?p.lengthCm:field==='name'?hairProductName(p.product):priceHairFields(p)[field]);
 const values=new Set([...defaults[field],...fromPrices,...extras,...overrides.map(r=>r.value)].filter(Boolean).map(String));
 for(const r of overrides)if(!includeHidden&&!r.active)values.delete(r.value);
 return [...values].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
}
export function salePriceAvailable(p,data){
 const fields={...priceHairFields(p),lengthCm:String(p.lengthCm)};
 return !Object.entries(fields).some(([key,value])=>data.orderCatalog?.[key]?.some(r=>!r.active&&r.value===value));
}
