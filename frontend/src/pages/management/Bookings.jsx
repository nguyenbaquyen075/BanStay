import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { management as api, listMyRequests } from '../../lib/store';
import { statuses, todayVN } from '../../lib/booking';
import { countBy, exportBookings } from '../../lib/dashboard';
import { Action, Badge, Data, Empty, I, Pages, Person, Search, Select, Table, Tabs, Timeline, Title, dates, date, money, nights, normalize, options, useWorkspace } from './shared';
import RequestActions from '../Requests';

export function Bookings(){
  const {admin,guest}=useWorkspace();
  const load=useCallback(async signal=>{
    if(guest)return {rows:await listMyRequests(signal)};
    const [rows,homes,users]=await Promise.all([api.bookings(admin,signal),api.homes(admin,signal),admin?api.users(signal):[]]);
    return {rows,homes,users};
  },[admin,guest]);
  return <Data load={load}>{(result,retry)=><List {...result} retry={retry}/>}</Data>;
}
function List({rows,homes=[],users=[],retry}){
  const {admin,owner,guest,base,changed}=useWorkspace();
  const {id}=useParams(),{state}=useLocation();
  const [params,setParams]=useSearchParams();
  const [checked,check]=useState([]),[bulk,setBulk]=useState(false);
  const get=key=>params.get(key)||'';
  const names=options(users);
  const status=get('status');
  const search=normalize(get('q').trim().replace(/^#/,''));
  const filtered=rows.filter(r=>(!status||r.status===status)&&(!get('home')||String(r.homestayId)===get('home'))&&
    (!get('from')||r.checkOut>get('from'))&&(!get('to')||r.checkIn<=get('to'))&&
    (!get('arrival')|| (get('arrival')==='next'?r.checkIn>=todayVN():r.checkIn<todayVN()))&&
    normalize([r.id,r.guestName,r.guestPhone,r.roomName,r.homestayName,names[r.ownerId]]).includes(search));
  if(get('sort')==='old')filtered.sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  else if(get('sort')==='date')filtered.sort((a,b)=>a.checkIn.localeCompare(b.checkIn));
  else filtered.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const size=8;
  const selectedId=get('item')||(params.has('item')?'':id);
  const index=filtered.findIndex(r=>String(r.id)===selectedId);
  const page=Math.max(1,Math.min(Math.ceil(filtered.length/size),+get('page')||Math.floor(index/size)+1));
  const visible=filtered.slice((page-1)*size,page*size);
  const selected=visible.find(r=>String(r.id)===selectedId)??visible[0];
  function update(key,value){
    const next=new URLSearchParams(params);
    if(key!=='item'){next.delete('page');next.set('item','');check([]);}
    if(value)next.set(key,value);else next.delete(key);
    setParams(next,{replace:true});
  }
  const choose=r=>update('item',r.id);
  const sent = guest && state?.sent ? rows.find(r => r.id === state.sent) : null;
  const pending=visible.filter(x=>x.status==='pending').map(x=>x.id);
  function done(){retry();changed();}
  const columns=[
    ...(owner?[[<input type="checkbox" aria-label="Chọn yêu cầu chờ trên trang" disabled={!pending.length} checked={pending.length>0&&checked.length===pending.length} onChange={e=>check(e.target.checked?pending:[])}/>,r=>r.status==='pending'&&<label><input type="checkbox" aria-label={'Chọn #'+r.id} checked={checked.includes(r.id)} onChange={e=>check(e.target.checked?[...checked,r.id]:checked.filter(k=>k!==r.id))}/></label>,'select-request']]:[]),
    ['Mã',r=><button className="code" onClick={()=>choose(r)}>#{r.id}</button>],
    ...(!guest?[['Khách',r=><><b>{r.guestName}</b><small>{r.guestPhone}</small></>,'guest-name']]:[]),
    ...(admin?[['Chủ homestay',r=>names[r.ownerId]]]:[]),
    ['Homestay',r=><><b>{r.homestayName}</b><small>{r.roomName} × {r.rooms}</small></>],
    ['Nhận – Trả',r=><>{dates(r)}<small>{nights(r)} đêm · {r.guests} khách</small></>,'num'],
    ['Ngày gửi',r=>date(r.createdAt),'num'],['Trạng thái',r=><Badge status={r.status}/>]
  ];
  return <>
    <Title action={guest?<Link className="btn" to={base+'/tin-nhan'}><I name="chat"/>Tin nhắn</Link>:<>{admin&&<span className="tag info">Chỉ xem</span>}<button className="btn" disabled={!filtered.length} onClick={()=>exportBookings(filtered)}><I name="download"/>Xuất CSV</button></>}>Yêu cầu đặt chỗ</Title>
    {sent?.status === 'pending' && <p className="notice ok" role="status">Đã gửi yêu cầu #{sent.id}. Vui lòng chờ chủ homestay xác nhận.</p>}
    {sent?.status === 'accepted' && <p className="notice ok" role="status">Yêu cầu #{sent.id} đã được xác nhận. Bạn có thể liên hệ chủ nhà ngay.</p>}
    <section className="card">
      <Tabs values={{'':'Tất cả',...statuses}} counts={{'':rows.length,...countBy(rows,'status')}} active={status} onChange={v=>update('status',v)}/>
      <div className="filter">
        <Search value={get('q')} onChange={v=>update('q',v)} placeholder={guest?'Tìm homestay, mã yêu cầu…':'Tìm mã, khách, homestay…'}/>
        {!guest&&<Select label="Homestay" choices={options(homes)} value={get('home')} onChange={v=>update('home',v)}/>}
        <label className="sm">Từ <input type="date" value={get('from')} onChange={e=>update('from',e.target.value)}/></label>
        <label className="sm">đến <input type="date" value={get('to')} min={get('from')} onChange={e=>update('to',e.target.value)}/></label>
        <Select label="Sắp xếp" value={get('sort')} choices={{'':'Mới nhất',old:'Cũ nhất',date:'Ngày đến tăng dần'}} all={false} onChange={v=>update('sort',v)}/>
        {get('arrival')&&<button className="link" onClick={()=>update('arrival','')}>Từ hôm nay ×</button>}
      </div>
    </section>
    {id&&!params.has('item')&&!rows.some(r=>String(r.id)===id)?<div className="notice err">Không tìm thấy yêu cầu. <Link to={base+'/yeu-cau'}>Về danh sách</Link></div>:
    <div className="grid details"><section className="card">
      {checked.length>0&&<div className="bulk between">Đã chọn {checked.length}<button className="btn mini danger" onClick={()=>setBulk(true)}>Từ chối đã chọn</button></div>}
      <Table rows={visible} selected={selected?.id} choose={choose} columns={columns} className="req compact" empty={!rows.length?'Chưa có yêu cầu đặt chỗ.':<button className="link" onClick={()=>setParams({})}>Không có kết quả · Xoá bộ lọc</button>}/>
      <Pages count={filtered.length} page={page} setPage={v=>update('page',v)}/>
    </section>
    {selected&&(guest?<Detail key={selected.id} item={selected} rows={rows} done={done}/>:<RemoteDetail key={selected.id} id={selected.id} rows={rows} names={names} done={done}/>)}</div>}
    {bulk&&<Bulk ids={checked} close={()=>setBulk(false)} done={done}/>}
  </>;
}
function Bulk({ids,close,done}){
  const [completed,setCompleted]=useState([]);
  return <Action danger reason title={'Từ chối '+ids.length+' yêu cầu?'} label="Xác nhận từ chối" description={'Đã xử lý '+completed.length+'/'+ids.length+'. Các yêu cầu sẽ dùng chung lý do.'}
    run={async v=>{
      for(const id of ids)if(!completed.includes(id)){
        try{await api.decide(id,'rejected',v.reason.trim());setCompleted(old=>[...old,id]);}
        catch(e){throw new Error('#'+id+' · '+e.message);}
      }
    }} success="Đã từ chối các yêu cầu đã chọn." close={()=>{close();if(completed.length)done();}} done={done}/>;
}
function RemoteDetail({id,...props}){
  const {admin}=useWorkspace();
  const load=useCallback(signal=>api.booking(admin,id,signal),[admin,id]);
  return <Data load={load}>{item=><Detail {...props} item={item}/>}</Data>;
}
function Detail({item:r,rows,names,done}){
  const {admin,owner,guest,base}=useWorkspace();
  const panel=useRef(null);
  const [params]=useSearchParams();
  const {id}=useParams();
  const explicit=params.get('item')??id;
  useEffect(()=>{
    if(explicit===String(r.id)&&window.matchMedia?.('(max-width: 1230px)').matches)panel.current?.scrollIntoView?.({block:'start'});
  },[explicit,r.id]);
  return <section ref={panel} className="card stack side-panel">
    <div className="between wrap"><h2>Yêu cầu #{r.id}</h2><Badge status={r.status}/></div>
    <Person name={r.guestName} sub={r.guestPhone||'Chưa có số điện thoại'}/><hr/>
    <div className="kv">Homestay<b><Link to={guest?'/homestays/'+r.slug:base+(admin?'/kiem-duyet/':'/homestay/')+r.homestayId}>{r.homestayName}</Link></b>
      {admin&&<>Chủ homestay<b>{names[r.ownerId]}</b></>}
      Loại phòng<b>{r.roomName} × {r.rooms}</b>Lưu trú<b>{dates(r)} · {nights(r)} đêm</b>Số khách<b>{r.guests} người</b>
      Giá tham khảo<b>{money(r.price==null?null:r.price*r.rooms*nights(r))}</b>
    </div>
    <div className="soft"><b>Ghi chú của khách</b><p>{r.note||'Không có ghi chú.'}</p></div>
    {guest&&<RequestActions item={r} done={done}/>}
    {owner&&r.status==='pending'&&<Inventory item={r} rows={rows} done={done}/>}
    {admin&&<Link className="link" to={base+'/nguoi-dung/'+r.guestId}>Xem tài khoản khách →</Link>}
    <hr/><h3>Lịch sử trạng thái</h3>{r.history.length?<Timeline rows={[...r.history].reverse()} render={v=>statuses[v.toStatus||v.status]}/>:<Empty>Chưa ghi nhận lịch sử.</Empty>}
  </section>;
}
export function Inventory({item:r,rows,done}){
  const [decision,setDecision]=useState(''),[stale,setStale]=useState(false);
  const load=useCallback(signal=>api.availability(r.roomTypeId,r.checkIn,r.checkOut,signal),[r]);
  const accept=decision==='accepted';
  const overlaps=rows.filter(b=>b.id!==r.id&&b.roomTypeId===r.roomTypeId&&['pending','accepted'].includes(b.status)&&b.checkIn<r.checkOut&&b.checkOut>r.checkIn);
  return <Data load={load}>{stock=><>
    <div className={'notice '+(stock.available<r.rooms?'err':'ok')}>{stock.available}/{stock.quantity} phòng trống trong kỳ · Cần {r.rooms} phòng</div>
    {overlaps.length>0&&<div className="rail sm"><b>{overlaps.length} yêu cầu khác trùng ngày</b>{overlaps.map(b=><Link className="between" key={b.id} to={'/quan-ly/yeu-cau/'+b.id}>#{b.id} · {b.guestName} <Badge status={b.status}/></Link>)}</div>}
    <div className="row panelbtn"><button className="btn primary" disabled={stock.available<r.rooms} onClick={()=>setDecision('accepted')}>Chấp nhận</button><button className="btn danger" onClick={()=>setDecision('rejected')}>Từ chối</button></div>
    {decision&&<Action title={(accept?'Chấp nhận':'Từ chối')+' yêu cầu #'+r.id+'?'} label={accept?'Xác nhận chấp nhận':'Xác nhận từ chối'} reason={!accept} danger={!accept}
      description={r.guestName+' · '+r.roomName+' × '+r.rooms+' · '+dates(r)+'. Bạn không thể hoàn tác quyết định này.'}
      run={async v=>{try{await api.decide(r.id,decision,v.reason?.trim());}catch(e){if(e.status===409)setStale(true);throw e;}}}
      success={accept?'Đã chấp nhận yêu cầu.':'Đã từ chối yêu cầu.'} done={done} close={()=>{setDecision('');if(stale)done();}}/>}
  </>}</Data>;
}
