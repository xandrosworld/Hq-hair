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

export async function managementWorkbook(report,customerRows,range,debtOnly=false){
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
  sheet.autoFilter={from:{row:3,column:1},to:{row:Math.max(3,sheet.rowCount),column:headers.length}};
  if(report.missing)sheet.addRow(['Một số đơn thiếu lịch sử hoặc ngày xác nhận. Số liệu liên quan có thể chưa đầy đủ.']);
 }
 if(!debtOnly){
  const metrics=sections.flatMap(([title,...labels],i)=>labels.map((label,j)=>[
   title,`${i+1}.${j+1} ${label}`,report.sections[i][j]??'—',
   report.sections[i][j]===null?'—':report.dong[i][j]??'Chưa có tỷ giá'
  ]));
  addSheet('Báo cáo quản trị','Báo cáo quản trị',['Mục','Chỉ tiêu','USD','VND'],metrics,[38,58,20,24]);
 }
 addSheet('Công nợ theo khách','Chi tiết công nợ theo khách hàng',['Khách hàng',...debtColumns.map(c=>c+' (USD)')],customerRows.map(row=>row.map(value=>value??'—')),[65,20,20,20,20]);
 if(!debtOnly){
  const details=report.details.flatMap((group,i)=>group.map(r=>[
   '4.'+(i+1)+' '+sections[3][i+1],r.code,i===2||i===3?'Ngày khách nhận':'Ngày duyệt',r.date,r.usd,r.vnd??'Chưa có tỷ giá'
  ]));
  addSheet('Chi tiết đơn hàng','Tình hình thực hiện đơn hàng',['Chỉ tiêu','Đơn hàng','Mốc thời gian','Ngày','USD','VND'],details,[58,22,20,16,20,24]);
 }
 return book.xlsx.writeBuffer();
}
