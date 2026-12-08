import {parseChatImages} from './chat-images.js';
import {hairSegment} from './hair-classification.js';
import {readFileSync} from 'node:fs';
import {migrateBrightColors} from './color-confirmations.js';
import {fileURLToPath} from 'node:url';
import {randomUUID,createHash} from 'node:crypto';
import {highestTone,adjustedPrice,matchingPrices,toneNames} from './pricing-domain.js';
import {cleanPriceEntry,priceEntryKey} from './price-entry.js';
import {planPricingImport} from './pricing-import.js';
const seed=JSON.parse(readFileSync(new URL('./resources/pricing-seed.json',import.meta.url),'utf8'));
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
export function setupPricing(router,db,audit){
 db.exec(`CREATE TABLE IF NOT EXISTS pricing(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS color_photos(id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS pricing_history(id TEXT PRIMARY KEY,time TEXT NOT NULL,actor TEXT NOT NULL,actor_name TEXT NOT NULL,details TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS pricing_requests(user_id TEXT NOT NULL,key TEXT NOT NULL,hash TEXT NOT NULL,result TEXT NOT NULL,PRIMARY KEY(user_id,key));`);
 for(const column of ['price_edit','color_edit'])if(!db.prepare('PRAGMA table_info(users)').all().some(c=>c.name===column))db.exec(`ALTER TABLE users ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`);
 db.prepare('INSERT OR IGNORE INTO pricing VALUES(1,?)').run(JSON.stringify(seed));
 migrateBrightColors(db,audit);
 const read=()=>{const data=JSON.parse(db.prepare('SELECT data FROM pricing WHERE id=1').get().data);return {...data,textures:data.textures||['Natural Straight','Natural Wavy'],prices:data.prices.map(p=>({...p,segment:hairSegment(p.segment)}))}};
 const can=(u,key)=>u.role==='manager'||(u.role==='sale'&&(key==='catalog_import'?(!!u.price_edit||!!u.color_edit):!!u[key]));
 const view=u=>({...read(),canEditPrices:can(u,'price_edit'),canEditColors:can(u,'color_edit')});
 router.use('/pricing',(req,res,next)=>['manager','sale','sales_lead'].includes(req.user.role)?next():res.status(403).json({error:'Bảng giá dành cho kinh doanh và quản trị.'}));
 router.get('/pricing',(req,res)=>res.json(view(req.user)));
 router.get('/pricing/images/:id',(req,res)=>{const id=req.params.id;const photo=db.prepare('SELECT mime,bytes FROM color_photos WHERE id=?').get(id);if(photo)return res.set({'Content-Type':photo.mime,'Cache-Control':'private, no-store'}).send(Buffer.from(photo.bytes));if(!seed.colors.some(c=>c.images.some(i=>i.id===id)))return res.status(404).end();res.type('webp').sendFile(fileURLToPath(new URL('./resources/color-images/'+id+'.webp',import.meta.url)))});
 router.get('/pricing/history',(req,res)=>{if(!can(req.user,'price_edit'))fail(403,'Bạn chưa được cấp quyền quản lý giá.');res.json(db.prepare('SELECT * FROM pricing_history ORDER BY rowid DESC LIMIT 50').all().map(h=>{const d=JSON.parse(h.details);return {id:h.id,time:h.time,actor:h.actor_name,...d,changes:d.changes.map(c=>({id:c.id,before:c.before,after:c.after}))}}))});
 router.post('/pricing/permissions/:id',(req,res)=>{
  if(req.user.role!=='manager')fail(403,'Chỉ quản trị được cấp quyền.');
  const u=db.prepare('SELECT * FROM users WHERE id=?').get(req.params.id);if(!u||u.role!=='sale')fail(400,'Chọn tài khoản kinh doanh.');
  if(typeof req.body.priceEdit!=='boolean'||typeof req.body.colorEdit!=='boolean')fail(400,'Quyền không hợp lệ.');
  db.exec('BEGIN IMMEDIATE');try{db.prepare('UPDATE users SET price_edit=?,color_edit=? WHERE id=?').run(+req.body.priceEdit,+req.body.colorEdit,u.id);audit(req.user,'pricing-permissions',u.id,{before:{priceEdit:!!u.price_edit,colorEdit:!!u.color_edit},after:req.body});db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}res.json({ok:true});
 });
 function adjustment(data,b){
  if(b.version!==data.version)fail(409,'Bảng giá đã thay đổi. Tải lại và xem trước lần nữa.');
  const percent=b.percent;if(typeof percent!=='number'||!Number.isFinite(percent)||percent<=-100||percent>1000||percent===0)fail(400,'Nhập tỷ lệ khác 0, lớn hơn -100% và không quá 1.000%.');
  if(Math.abs(percent*100-Math.round(percent*100))>0.0000001)fail(400,'Tỷ lệ điều chỉnh tối đa hai chữ số thập phân.');
  const scope=b.scope||{};if(Object.keys(scope).some(k=>!['tier','product','tone'].includes(k)))fail(400,'Phạm vi không hợp lệ.');
  const selected=matchingPrices(data.prices,scope);if(!selected.length)fail(400,'Không có giá trong phạm vi đã chọn.');
  const changes=selected.map(p=>({id:p.id,before:p.price,after:adjustedPrice(p.price,percent)}));
  if(changes.some(c=>c.after<=0||c.after>100000))fail(400,'Giá sau điều chỉnh phải lớn hơn 0 và không quá 100.000 USD.');
  return {percent,scope,changes};
 }
 router.post('/pricing/preview',(req,res)=>{if(!can(req.user,'price_edit'))fail(403,'Bạn chưa được cấp quyền quản lý giá.');res.json(adjustment(read(),req.body))});
 function write(req,res,permission,fn){
  if(!can(req.user,permission))fail(403,'Bạn chưa được cấp quyền thực hiện thao tác này.');
  const key=req.get('Idempotency-Key');if(!key||!/^[\w-]{16,100}$/.test(key))fail(400,'Thiếu mã thao tác.');
  const hash=createHash('sha256').update(req.path+JSON.stringify(req.body)).digest('hex');
  const prior=db.prepare('SELECT * FROM pricing_requests WHERE user_id=? AND key=?').get(req.user.id,key);
  if(prior){if(prior.hash!==hash)fail(409,'Mã thao tác đã được sử dụng.');return res.json(view(req.user))}
  db.exec('BEGIN IMMEDIATE');try{const data=read();if(req.body.version!==data.version)fail(409,'Danh mục đã thay đổi. Tải lại trước khi tiếp tục.');fn(data);data.version++;db.prepare('UPDATE pricing SET data=? WHERE id=1').run(JSON.stringify(data));db.prepare('INSERT INTO pricing_requests VALUES(?,?,?,?)').run(req.user.id,key,hash,'{}');db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}res.json(view(req.user));
 }
 const importPlan=(req,data)=>planPricingImport(data,req.body,{prices:can(req.user,'price_edit'),colors:can(req.user,'color_edit')});
 router.post('/pricing/import/preview',(req,res)=>{
  if(!can(req.user,'catalog_import'))fail(403,'Bạn chưa được cấp quyền nhập giá hoặc màu.');
  res.json(importPlan(req,read()));
 });
 router.post('/pricing/import',(req,res)=>write(req,res,'catalog_import',data=>{
  const plan=importPlan(req,data);if(plan.errors.length)fail(400,`${plan.errors[0].location}: ${plan.errors[0].message}`);
  const changed=plan.changes.filter(c=>['create','update'].includes(c.action));if(!changed.length)fail(400,'Không có thay đổi cần lưu.');
  const time=new Date().toISOString(),changes=[];
  for(const c of changed){
   const list=c.kind==='price'?data.prices:data.colors,existing=list.find(p=>p.id===c.existingId);
   const row={...(existing||{}),...c.row,id:existing?.id||randomUUID(),updatedAt:time,updatedBy:req.user.name};
   if(c.kind==='price')row.source={file:String(req.body.fileName||'Excel').slice(0,180),sheet:c.location,cell:''};
   else {row.images=existing?.images||[];row.components=existing?.components||[];row.unlistedComponents=existing?.unlistedComponents||[];}
   changes.push({id:row.id,before:c.before,after:c.kind==='price'?row.price:row.code,kind:c.kind,beforeRow:existing?structuredClone(existing):null,afterRow:row});
   if(existing)Object.assign(existing,row);else list.push(row);
  }
  for(const c of data.colors){
   if(c.unlistedComponents?.length){for(const code of [...c.unlistedComponents]){const base=data.colors.find(x=>!['Ombre','Piano','Balayage'].includes(x.category)&&x.code.replace(/^#/,'').toLowerCase()===code.replace(/^#/,'').toLowerCase());if(base){c.components=[...new Set([...c.components,base.id])];c.unlistedComponents=c.unlistedComponents.filter(x=>x!==code)}}}
   if(c.components?.length){const tones=c.components.map(id=>data.colors.find(x=>x.id===id)?.tone);c.tone=tones.includes('blonde')?'blonde':c.unlistedComponents?.length?null:highestTone(tones)}
  }
  const id=randomUUID();db.prepare('INSERT INTO pricing_history VALUES(?,?,?,?,?)').run(id,time,req.user.id,req.user.name,JSON.stringify({kind:'import',version:data.version+1,counts:plan.counts,changes}));
  audit(req.user,'pricing-import',id,{fileName:String(req.body.fileName||'').slice(0,180),counts:plan.counts});
 }));
 router.post('/pricing/entries',(req,res)=>write(req,res,'price_edit',data=>{
  const existing=req.body.id&&data.prices.find(p=>p.id===req.body.id);
  if(req.body.id&&!existing)fail(404,'Không tìm thấy mức giá.');
  const cleaned=cleanPriceEntry(req.body,existing);
  if(!existing&&data.prices.some(p=>priceEntryKey(p)===priceEntryKey(cleaned)))fail(409,'Mức giá cho sản phẩm, quy cách, chiều dài và tông này đã có. Chọn Sửa giá ở dòng hiện có.');
  if(!existing&&data.prices.length>=20000)fail(400,'Danh mục đã đạt giới hạn 20.000 mức giá.');
  const before=existing?structuredClone(existing):null,time=new Date().toISOString();
  const row={...cleaned,id:existing?.id||randomUUID(),source:existing?.source||{file:'',sheet:'Nhập trực tiếp',cell:''},updatedAt:time,updatedBy:req.user.name};
  if(existing)Object.assign(existing,row);else data.prices.push(row);
  const historyId=randomUUID(),kind=existing?'entry-update':'entry-create';
  db.prepare('INSERT INTO pricing_history VALUES(?,?,?,?,?)').run(historyId,time,req.user.id,req.user.name,JSON.stringify({kind,version:data.version+1,row,beforeRow:before,note:row.note,changes:[{id:row.id,before:before?.price??null,after:row.price}]}));
  audit(req.user,kind,row.id,{before,after:row});
 }));
 router.post('/pricing/adjust',(req,res)=>write(req,res,'price_edit',data=>{
  const change=adjustment(data,req.body);const map=new Map(change.changes.map(c=>[c.id,c.after]));for(const p of data.prices)if(map.has(p.id))p.price=map.get(p.id);
  const id=randomUUID();db.prepare('INSERT INTO pricing_history VALUES(?,?,?,?,?)').run(id,new Date().toISOString(),req.user.id,req.user.name,JSON.stringify({...change,version:data.version+1,kind:'adjust'}));audit(req.user,'price-adjust',id,{percent:change.percent,scope:change.scope,count:change.changes.length});
 }));
 router.post('/pricing/restore',(req,res)=>write(req,res,'price_edit',data=>{
  const last=db.prepare('SELECT * FROM pricing_history ORDER BY rowid DESC LIMIT 1').get();if(!last||last.id!==req.body.historyId)fail(409,'Chỉ khôi phục lần điều chỉnh giá gần nhất.');const old=JSON.parse(last.details);if(old.kind!=='adjust')fail(400,'Lần điều chỉnh đã được khôi phục.');
  const changes=old.changes.map(c=>({id:c.id,before:c.after,after:c.before}));for(const c of changes){const p=data.prices.find(p=>p.id===c.id);if(!p||p.price!==c.before)fail(409,'Giá đã thay đổi. Không thể khôi phục.');p.price=c.after}
  const id=randomUUID();db.prepare('INSERT INTO pricing_history VALUES(?,?,?,?,?)').run(id,new Date().toISOString(),req.user.id,req.user.name,JSON.stringify({kind:'restore',restored:last.id,version:data.version+1,changes}));audit(req.user,'price-restore',id,{restored:last.id});
 }));
 router.post('/pricing/order-catalog',(req,res)=>write(req,res,'price_edit',data=>{
  const {field,active}=req.body;
  let value=typeof req.body.value==='string'?req.body.value.normalize('NFC').trim():'';
  if(!['name','origin','segment','lengthCm'].includes(field)||typeof active!=='boolean'||!value||value.length>100)fail(400,'Giá trị danh mục không hợp lệ.');
  if(field==='lengthCm'){const n=Number(value);if(!(n>0&&n<=300))fail(400,'Chiều dài phải từ trên 0 đến 300 cm.');value=String(n)}
  data.orderCatalog??={};const entries=data.orderCatalog[field]??=[];
  const entry=entries.find(r=>r.value===value);
  if(entry)entry.active=active;else entries.push({value,active});
  audit(req.user,'order-catalog',field,{value,active});
 }));
 router.post('/pricing/textures',(req,res)=>write(req,res,'color_edit',data=>{
  const name=typeof req.body.name==='string'?req.body.name.normalize('NFC').trim().replace(/\s+/g,' '):'';
  if(!name||name.length>100)fail(400,'Nhập tên kiểu tóc từ 1 đến 100 ký tự.');
  if(data.textures.some(t=>t.toLocaleLowerCase('vi')===name.toLocaleLowerCase('vi')))fail(400,'Kiểu tóc này đã có trong danh mục.');
  data.textures.push(name);audit(req.user,'texture-create',name,{name});
 }));
 router.post('/pricing/colors',(req,res)=>write(req,res,'color_edit',data=>{
  const b=req.body,code=String(b.code||'').trim(),category=b.category;
  if(!code||code.length>120||!['Black','Brown','Blonde','Other','Ombre','Piano','Balayage'].includes(category))fail(400,'Kiểm tra mã và loại màu.');
  const existing=b.id&&data.colors.find(c=>c.id===b.id);if(b.id&&!existing)fail(404,'Không tìm thấy màu.');
  const colorKey=value=>value.trim().replace(/^#/,'').toLowerCase();
  if(!colorKey(code))fail(400,'Nhập mã màu sau dấu #.');
  if(data.colors.some(c=>c.id!==b.id&&colorKey(c.code)===colorKey(code)))fail(400,'Mã màu đã có trong danh mục.');
  const components=Array.isArray(b.components)?[...new Set(b.components)]:[];
  const mix=['Ombre','Piano','Balayage'].includes(category);
  if(mix&&components.length<2)fail(400,'Màu phối cần ít nhất hai màu thành phần.');
  if(mix&&existing&&data.colors.some(c=>c.components?.includes(existing.id)))fail(400,'Màu đang được dùng làm thành phần. Giữ loại màu đơn hoặc tạo mẫu phối mới.');
  if(components.length>20||components.some(id=>id===b.id||!data.colors.some(c=>c.id===id&&c.tone&&!['Ombre','Piano','Balayage'].includes(c.category))))fail(400,'Chọn màu đơn đã xác định tông.');
  const tone=mix?highestTone(components.map(id=>data.colors.find(c=>c.id===id).tone)):({Black:'black',Brown:'brown',Blonde:'blonde',Other:'blonde'})[category];
  if(!tone||!Object.hasOwn(toneNames,tone))fail(400,'Chọn các màu thành phần để xác định tông giá.');
  const color={id:existing?.id||randomUUID(),code,category,tone,components,images:existing?.images||[],note:String(b.note||'').trim().slice(0,1000),unlistedComponents:[]};
  const uploads=b.uploads??[];
  if(!Array.isArray(uploads)||uploads.length>4||uploads.some(f=>typeof f?.data!=='string'||!f.data.startsWith('data:image/')||f.data.length>7_000_000))fail(400,'Chọn tối đa 4 ảnh JPG, PNG hoặc WebP, mỗi ảnh tối đa 5 MB.');
  for(const f of parseChatImages(uploads)){if(f.size>5*1024*1024)fail(400,'Ảnh vượt 5 MB.');db.prepare('INSERT INTO color_photos VALUES(?,?,?)').run(f.id,f.mime,f.bytes);color.images.push({id:f.id,kind:'Product',name:f.name})}
  if(existing)Object.assign(existing,color);else data.colors.push(color);
  // Refresh dependent mixes when a base color is corrected; preserve unresolved source components.
  for(const c of data.colors){
   if(!mix&&c.unlistedComponents?.some(code=>code.toUpperCase()===color.code.replace(/^#/,'').toUpperCase())){c.components=[...new Set([...c.components,color.id])];c.unlistedComponents=c.unlistedComponents.filter(code=>code.toUpperCase()!==color.code.replace(/^#/,'').toUpperCase())}
   if(c.components?.includes(color.id)){const tones=c.components.map(id=>data.colors.find(x=>x.id===id)?.tone);c.tone=tones.includes('blonde')?'blonde':c.unlistedComponents?.length?null:highestTone(tones)}
  }
  audit(req.user,'color-save',color.id,{code,tone,components});
 }));
}
