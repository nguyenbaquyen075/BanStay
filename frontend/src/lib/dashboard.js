import {statuses} from './booking.js';
export const countBy=(rows,key)=>rows.reduce((counts,r)=>{counts[r[key]]=(counts[r[key]]||0)+1;return counts;},{});
export function csvCell(value){
  const text=String(value??'');
  return '"'+(/^[\s]*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
}
export function exportCSV(name,rows){
  const csv=rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export function exportBookings(rows){
  exportCSV('yeu-cau-dat-cho',[['Mã','Khách','Homestay','Loại phòng','Nhận','Trả','Số phòng','Số khách','Trạng thái','Ngày gửi (UTC)','Giá tham khảo / đêm'],
    ...rows.map(r=>[r.id,r.guestName,r.homestayName,r.roomName,r.checkIn,r.checkOut,r.rooms,r.guests,statuses[r.status],r.createdAt,r.price])]);
}
export const percent=(part,total)=>total?(100*part/total).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%':'—';
export function occupancy(rows,homes,start,end){
  const capacity=homes.flatMap(h=>h.roomTypes).reduce((sum,r)=>sum+r.quantity,0);
  const used=rows.filter(r=>r.status==='accepted').reduce((sum,r)=>sum+r.rooms*Math.max(0,Date.parse(r.checkOut<end?r.checkOut:end)-Date.parse(r.checkIn>start?r.checkIn:start)),0);
  return percent(used,capacity*(Date.parse(end)-Date.parse(start)));
}
