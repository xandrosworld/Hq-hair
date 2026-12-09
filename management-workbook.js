export const sections=[
 ['Thông tin đơn hàng','Giá trị đặt hàng trong kỳ (trước chiết khấu)','Giá trị chiết khấu','Phí vận chuyển thu hộ'],
 ['Thông tin tiền thu vào','Tiền hàng thu từ đơn kỳ trước','Tiền hàng thu từ đơn kỳ này','Phí vận chuyển đã thu hộ'],
 ['Công nợ','Công nợ đầu kỳ','Phải thu phát sinh trong kỳ','Thu tiền trong kỳ','Công nợ cuối kỳ'],
 ['Tình hình thực hiện đơn hàng','Giá trị còn phải giao đầu kỳ','Giá trị đơn hàng chốt trong kỳ','Doanh thu từ đơn kỳ trước giao trong kỳ','Doanh thu từ đơn kỳ này giao trong kỳ','Giá trị còn phải giao cuối kỳ']
];
export const debtColumns=['Đầu kỳ','Phát sinh','Thu trong kỳ','Cuối kỳ'];

export function customerDebtRows(report,names){
 return report.rows.map(c=>[
  [names.get(c.key),c.key].filter(Boolean).join(' '),
  report.sections[2][0]===null?null:c.opening,c.charges,c.paid,
  report.sections[2][3]===null?null:c.closing
 ]);
}

export function detailDateLabel(section,line){
 if(section===1||(section===2&&line===2))return 'Ngày xác nhận thu';
 if(section===2&&(line===0||line===3))return 'Ngày chốt số dư';
 if(section===3&&(line===2||line===3))return 'Ngày khách nhận';
 return 'Ngày duyệt';
}

function managementTables(report,customerRows,debtOnly,names){
 const tables=[];
 const addSheet=(name,title,headers,rows,widths)=>tables.push({name,title,headers,rows,widths});
 if(!debtOnly){
  const metrics=sections.flatMap(([title,...labels],i)=>labels.map((label,j)=>[
   title,`${i+1}.${j+1} ${label}`,report.sections[i][j]??'—',
   report.sections[i][j]===null?'—':report.dong[i][j]??'Chưa có tỷ giá'
  ]));
  addSheet('Báo cáo quản trị','Báo cáo quản trị',['Mục','Chỉ tiêu','USD','VND'],metrics,[38,58,20,24]);
 }
 addSheet('Công nợ theo khách','Chi tiết công nợ theo khách hàng',['Khách hàng',...debtColumns.map(c=>c+' (USD)')],[...customerRows,['Tổng cộng',...report.sections[2]]].map(row=>row.map(value=>value??'—')),[65,20,20,20,20]);
 if(!debtOnly){
  const details=report.detailGroups.flatMap((lines,section)=>lines.flatMap((group,line)=>group.map(r=>[
   (section+1)+'.'+(line+1)+' '+sections[section][line+1],r.code,
   detailDateLabel(section,line),r.date,r.usd,r.vnd??'Chưa có tỷ giá',names.get(r.customer)||'',r.customer||'',r.receipt||''
  ])));
  addSheet('Chi tiết đơn hàng','Chi tiết các chỉ tiêu',['Chỉ tiêu','Đơn hàng','Mốc thời gian','Ngày','USD','VND','Tên khách hàng','Mã khách','Mã giao dịch'],details,[58,22,20,16,20,24,38,22,24]);
 }
 return tables;
}

export function managementPrintHTML(report,customerRows,range,debtOnly=false,names=new Map()){
 const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const title=debtOnly?'Chi tiết công nợ theo khách hàng':'Báo cáo quản trị';
 const tables=managementTables(report,customerRows,debtOnly,names).map(({title,headers,rows})=>
  '<section><h2>'+escape(title)+'</h2><table><thead><tr>'+headers.map(h=>'<th>'+escape(h)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map(v=>'<td>'+escape(typeof v==='number'?v.toLocaleString('vi-VN'):v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></section>'
 ).join('');
 return '<!doctype html><html lang="vi"><meta charset="utf-8"><title>'+title+'</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px Arial}table{border-collapse:collapse;width:100%}th,td{padding:5px;border:1px solid #999}thead{display:table-header-group}tr{break-inside:avoid}section+section{break-before:page}</style><h1>'+title+'</h1><p>'+escape(range.from)+' → '+escape(range.to)+'</p>'+(report.missing?'<p>Một số đơn thiếu lịch sử hoặc ngày xác nhận.</p>':'')+tables+'</html>';
}

export async function managementWorkbook(report,customerRows,range,debtOnly=false,names=new Map()){
 const {default:ExcelJS}=await import('exceljs');
 const book=new ExcelJS.Workbook();
 function addSheet(name,title,headers,rows,widths){
  const sheet=book.addWorksheet(name,{views:[{state:'frozen',ySplit:3}]});
  sheet.addRow([title]);sheet.mergeCells(1,1,1,headers.length);sheet.getRow(1).font={bold:true,size:14};
  sheet.addRow([range.from+' → '+range.to]);sheet.mergeCells(2,1,2,headers.length);
  const header=sheet.addRow(headers);header.font={bold:true,color:{argb:'FFFFFFFF'}};
  header.eachCell(cell=>{cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF17384C'}}});
  sheet.addRows(rows);widths.forEach((width,i)=>{sheet.getColumn(i+1).width=width});
  sheet.eachRow((row,index)=>{if(index>3)row.eachCell((cell,col)=>{
   if(typeof cell.value==='number')cell.numFmt=headers[col-1]==='VND'?'#,##0':'#,##0.00';
  })});
  const border=Object.fromEntries(['top','bottom','left','right'].map(side=>[side,{style:'thin',color:{argb:'FFD0D8DD'}}]));
  sheet.eachRow((row,index)=>{if(index>=3)for(let col=1;col<=headers.length;col++)row.getCell(col).border=border});
  if(name==='Công nợ theo khách')sheet.lastRow.font={bold:true};
  sheet.autoFilter={from:{row:3,column:1},to:{row:Math.max(3,sheet.rowCount),column:headers.length}};
  if(report.missing)sheet.addRow(['Một số đơn thiếu lịch sử hoặc ngày xác nhận. Số liệu liên quan có thể chưa đầy đủ.']);
 }
 for(const {name,title,headers,rows,widths} of managementTables(report,customerRows,debtOnly,names))addSheet(name,title,headers,rows,widths);
 return book.xlsx.writeBuffer();
}
