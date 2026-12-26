import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Dialog from '../../components/Dialog';
import { Avatar } from '../../components/AccountState';
import { management as api } from '../../lib/store';
import { exportCSV } from '../../lib/dashboard';
import { todayVN } from '../../lib/booking';
import { Badge, Data, I, Pages, Search, Select, Table, Title, dates, normalize, useWorkspace } from './shared';

const load=signal=>api.bookings(false,signal);
function customers(rows,home){
  const groups=new Map(),today=todayVN();
  for(const r of rows){
    if(home&&String(r.homestayId)!==home)continue;
    if(!groups.has(r.guestId))groups.set(r.guestId,[]);
    groups.get(r.guestId).push(r);
  }
  return [...groups.values()].map(history=>{
    history.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const accepted=history.filter(r=>r.status==='accepted').sort((a,b)=>a.checkIn.localeCompare(b.checkIn));
    const previous=accepted.filter(r=>r.checkIn<=today).at(-1);
    const next=accepted.find(r=>r.checkIn>today);
    return {id:history[0].guestId,name:history[0].guestName,phone:history.find(r=>r.guestPhone)?.guestPhone,
      history,accepted:accepted.length,previous,next};
  });
}
function download(rows){
  exportCSV('khach-hang',[
    ['Tên khách','Số điện thoại','Yêu cầu','Đã chấp nhận','Lưu trú gần nhất','Sắp tới','Homestay'],
    ...rows.map(r=>[r.name,r.phone,r.history.length,r.accepted,r.previous&&dates(r.previous),r.next&&dates(r.next),
      [...new Set(r.history.map(b=>b.homestayName))].join(', ')]),
  ]);
}
function MessageButton({booking}){
  const {base}=useWorkspace();
  const navigate=useNavigate();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function open(){
    setBusy(true);setError('');
    try{
      const thread=await api.bookingConversation(booking.id);
      navigate(base+'/tin-nhan?c='+thread.id);
    }catch(e){setError(e.message);setBusy(false);}
  }
  return <><button className="btn mini" disabled={busy} onClick={open} title={booking.homestayName}>
    <I name="chat"/>{busy?'Đang mở…':'Nhắn tin'}
  </button>{error&&<small className="red" role="alert">{error}</small>}</>;
}
function History({customer,close}){
  return <Dialog className="dash action-dialog" title={'Lịch sử yêu cầu · '+customer.name} close={close}>
    <div className="stack">{customer.history.map(r=><section key={r.id} className="rail">
      <div className="between wrap"><Link className="link" to={'/quan-ly/yeu-cau/'+r.id}>#{r.id} · {r.homestayName}</Link><Badge status={r.status}/></div>
      <p>{dates(r)} · {r.roomName} × {r.rooms} · {r.guests} khách</p>
      <div className="between wrap"><small>{r.guestPhone||'Không kèm số điện thoại'}</small><MessageButton booking={r}/></div>
      <hr/>
    </section>)}</div>
  </Dialog>;
}
export default function Customers(){
  const [q,setQ]=useState(''),[home,setHome]=useState(''),[selected,select]=useState(null),[page,setPage]=useState(1);
  const update=set=>v=>{set(v);setPage(1);};
  return <Data load={load}>{rows=>{
    const shown=customers(rows,home).filter(r=>normalize([r.name,r.phone]).includes(normalize(q.trim())));
    return <><Title action={<button className="btn" disabled={!shown.length} onClick={()=>download(shown)}><I name="download"/>Xuất CSV</button>}>Khách hàng</Title>
      <section className="card">
        <div className="filter"><Search value={q} onChange={update(setQ)} placeholder="Tìm tên khách, số điện thoại…"/>
          <Select value={home} onChange={update(setHome)} label="Homestay" choices={Object.fromEntries(rows.map(b=>[b.homestayId,b.homestayName]))}/></div>
        <Table rows={shown.slice((page-1)*10,page*10)} choose={select} empty={rows.length?'Không tìm thấy khách phù hợp.':'Chưa có khách gửi yêu cầu.'} columns={[
          ['Khách hàng',r=><div className="person"><Avatar name={r.name}/><button className="link" onClick={()=>select(r)}>{r.name}</button></div>,'guest-name'],
          ['Điện thoại',r=>r.phone||'—'],['Yêu cầu',r=>r.history.length],['Đã chấp nhận',r=>r.accepted],
          ['Lưu trú gần nhất',r=>r.previous?dates(r.previous):'—','num'],['Sắp tới',r=>r.next?dates(r.next):'—','num'],
          ['Liên hệ',r=><MessageButton booking={r.history[0]}/>],
        ]}/>
        <Pages count={shown.length} size={10} page={page} setPage={setPage}/>
      </section>
      {selected&&<History customer={selected} close={()=>select(null)}/>}</>;
  }}</Data>;
}
