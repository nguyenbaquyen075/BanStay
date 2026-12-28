import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { management as api, listMyRequests } from '../../lib/store';
import { statuses, todayVN } from '../../lib/booking';
import { exportBookings } from '../../lib/dashboard';
import { bookingPage, filterBookings } from '../../lib/listing';
import useResource from '../../api/useResource';
import { Action, Badge, Data, Empty, I, Pages, Person, Search, Select, State, Table, Tabs, Timeline, Title, dates, date, money, nights, options, usePaged, useWorkspace } from './shared';
import RequestActions from '../Requests';

const size=8;
export function Bookings(){
  const {admin,guest}=useWorkspace();
  const [params]=useSearchParams();
  const {id}=useParams();
  const get=key=>params.get(key)||'';
  const query={...Object.fromEntries(['status','home','from','to','arrival','q','sort'].map(k=>[k,get(k)])),page:get('page')||1,limit:size};
  const selectedId=get('item')||(params.has('item')?'':id||'');
  // Khách tải đủ yêu cầu của mình rồi lọc tại chỗ; chủ nhà và quản trị lọc, phân trang ở máy chủ.
  const fetchRows=useCallback((query,signal)=>guest?listMyRequests(signal):api.bookingPage(admin,query,signal),[admin,guest]);
  const resource=usePaged(fetchRows,guest?{}:query);
  function guestPage(all){
    const index=filterBookings(all,query).findIndex(r=>String(r.id)===selectedId);
    return {...bookingPage(all,{...query,page:get('page')||Math.floor(Math.max(0,index)/size)+1}),all};
  }
  const loadHomes=useCallback(signal=>guest?Promise.resolve([]):api.homes(admin,signal),[admin,guest]);
  const homes=useResource(loadHomes);
  return <>{guest&&<Title action={<Link className="btn" to="/tai-khoan/tin-nhan"><I name="chat"/>Tin nhắn</Link>}>Yêu cầu đặt chỗ</Title>}
    <State resource={resource}>{(result,retry)=><List result={guest?guestPage(result):result} homes={homes.data||[]} query={query} selectedId={selectedId} retry={retry}/>}</State></>;
}
function List({result,homes,query,selectedId,retry}){
  const {admin,owner,guest,base,changed,notify}=useWorkspace();
  const {id}=useParams(),{state}=useLocation();
  const [params,setParams]=useSearchParams();
  const [checked,check]=useState([]),[bulk,setBulk]=useState(false);
  const get=key=>params.get(key)||'';
  const {data:visible,total,counts,page,all}=result;
  const found=visible.find(r=>String(r.id)===selectedId)??(guest?null:selectedId?null:visible[0]);
  const selected=guest?found??visible[0]:found;
  // Đường dẫn trực tiếp tới yêu cầu nằm ngoài trang đang xem vẫn mở được chi tiết.
  const remoteId=guest?null:selected?.id??selectedId;
  function update(key,value){
    const next=new URLSearchParams(params);
    if(key!=='item'){next.delete('page');next.set('item','');check([]);}
    if(value)next.set(key,value);else next.delete(key);
    setParams(next,{replace:true});
  }
  const choose=r=>update('item',r.id);
  const sent = guest && state?.sent ? all.find(r => r.id === state.sent) : null;
  const pending=visible.filter(x=>x.status==='pending').map(x=>x.id);
  // Danh sách giữ nguyên khi tải lại (không remount), nên phải tự bỏ chọn.
  function done(){check([]);retry();changed();}
  async function download(){
    try{exportBookings(await api.bookings(admin,undefined,{...query,page:undefined,limit:undefined}));}
    catch(e){notify(e.message,true);}
  }
  const totalAll=Object.values(counts).reduce((a,b)=>a+b,0);
  const columns=[
    ...(owner?[[<input type="checkbox" aria-label="Chọn yêu cầu chờ trên trang" disabled={!pending.length} checked={pending.length>0&&checked.length===pending.length} onChange={e=>check(e.target.checked?pending:[])}/>,r=>r.status==='pending'&&<label><input type="checkbox" aria-label={'Chọn #'+r.id} checked={checked.includes(r.id)} onChange={e=>check(e.target.checked?[...checked,r.id]:checked.filter(k=>k!==r.id))}/></label>,'select-request']]:[]),
    ['Mã',r=><><button className="code" onClick={()=>choose(r)}>#{r.id}</button>{!guest&&<small className="num">{date(r.createdAt)}</small>}</>],
    ...(!guest?[['Khách',r=><><b>{r.guestName}</b><small>{r.guestPhone}</small></>,'guest-name']]:[]),
    ...(admin?[['Chủ homestay',r=>r.ownerName]]:[]),
    ['Homestay',r=>guest?<Person home src={r.image} name={r.homestayName} sub={r.roomName+' × '+r.rooms}/>:<><b>{r.homestayName}</b><small>{r.roomName} × {r.rooms}</small></>],
    ['Nhận – Trả',r=><>{dates(r)}<small>{nights(r)} đêm · {r.guests} khách</small></>,'num'],
    ...(guest?[['Ngày gửi',r=>date(r.createdAt),'num']]:[]),['Trạng thái',r=><Badge status={r.status}/>]
  ];
  return <>
    {!guest&&<Title action={<>{admin&&<span className="tag info">Chỉ xem</span>}<button className="btn" disabled={!total} onClick={download}><I name="download"/>Xuất CSV</button></>}>Yêu cầu đặt chỗ</Title>}
    {sent?.status === 'pending' && <p className="notice ok" role="status">Đã gửi yêu cầu #{sent.id}. Vui lòng chờ chủ homestay xác nhận.</p>}
    {sent?.status === 'accepted' && <p className="notice ok" role="status">Yêu cầu #{sent.id} đã được xác nhận. Bạn có thể liên hệ chủ nhà ngay.</p>}
    <section className="card">
      <Tabs values={{'':'Tất cả',...statuses}} counts={{'':totalAll,...counts}} active={get('status')} onChange={v=>update('status',v)}/>
      <div className="filter">
        <Search value={get('q')} onChange={v=>update('q',v)} placeholder={guest?'Tìm homestay, mã yêu cầu…':'Tìm mã, khách, homestay…'}/>
        {!guest&&<Select label="Homestay" choices={options(homes)} value={get('home')} onChange={v=>update('home',v)}/>}
        <label className="sm">Từ <input type="date" value={get('from')} onChange={e=>update('from',e.target.value)}/></label>
        <label className="sm">đến <input type="date" value={get('to')} min={get('from')} onChange={e=>update('to',e.target.value)}/></label>
        <Select label="Sắp xếp" value={get('sort')} choices={{'':'Mới nhất',old:'Cũ nhất',date:'Ngày đến tăng dần'}} all={false} onChange={v=>update('sort',v)}/>
        {get('arrival')&&<button className="link" onClick={()=>update('arrival','')}>Từ hôm nay ×</button>}
      </div>
    </section>
    {guest&&id&&!params.has('item')&&!all.some(r=>String(r.id)===id)?<div className="notice err">Không tìm thấy yêu cầu. <Link to={base+'/yeu-cau'}>Về danh sách</Link></div>:
    <div className={'grid details requests'}><section className="card">
      {checked.length>0&&<div className="bulk between">Đã chọn {checked.length}<button className="btn mini danger" onClick={()=>setBulk(true)}>Từ chối đã chọn</button></div>}
      <Table rows={visible} selected={selected?.id} choose={choose} columns={columns} className={'req compact'+(guest?'':' staff')} empty={!totalAll?'Chưa có yêu cầu đặt chỗ.':<button className="link" onClick={()=>setParams({})}>Không có kết quả · Xoá bộ lọc</button>}/>
      <Pages count={total} page={page} setPage={v=>update('page',v)}/>
    </section>
    {guest?selected&&<Detail key={selected.id} item={selected} done={done}/>:!!remoteId&&<RemoteDetail key={remoteId} row={selected??visible} id={remoteId} done={done}/>}</div>}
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
function RemoteDetail({id,row,...props}){
  const {admin}=useWorkspace();
  // Danh sách tải lại thì row đổi: tải lại cả chi tiết và tồn phòng, không giữ trạng thái cũ.
  const load=useCallback(signal=>api.booking(admin,id,signal),[admin,id,row]);
  return <Data load={load}>{item=><Detail {...props} item={item}/>}</Data>;
}
function Detail({item:r,done}){
  const {admin,owner,guest,base}=useWorkspace();
  const panel=useRef(null);
  const [params]=useSearchParams();
  const {id}=useParams();
  const explicit=params.get('item')??id;
  const label=(icon,text)=><span className="row"><I name={icon}/>{text}</span>;
  useEffect(()=>{
    if(explicit===String(r.id)&&window.matchMedia?.('(max-width: 1230px)').matches)panel.current?.scrollIntoView?.({block:'start'});
  },[explicit,r.id]);
  return <section ref={panel} className="card stack side-panel">
    <div className="between wrap"><h2>Yêu cầu #{r.id}</h2><Badge status={r.status}/></div>
    <Person name={r.guestName} sub={r.guestPhone||'Chưa có số điện thoại'}/><hr/>
    <div className="kv">{label('home','Homestay')}<b><Link to={guest?'/homestays/'+r.slug:base+(admin?'/kiem-duyet/':'/homestay/')+r.homestayId}>{r.homestayName}</Link></b>
      {admin&&<>{label('user','Chủ homestay')}<b>{r.ownerName}</b></>}
      {label('bed','Loại phòng')}<b>{r.roomName} × {r.rooms}</b>{label('calendar','Lưu trú')}<b>{dates(r)} · {nights(r)} đêm</b>{label('users','Số khách')}<b>{r.guests} người</b>
      {label('tag','Giá tham khảo')}<b>{money(r.price==null?null:r.price*r.rooms*nights(r))}</b>
    </div>
    <div className="soft"><b>{label('chat','Ghi chú của khách')}</b><p>{r.note||'Không có ghi chú.'}</p></div>
    {guest&&<RequestActions item={r} done={done}/>}
    {owner&&r.status==='pending'&&<Inventory item={r} done={done}/>}
    {admin&&<Link className="link" to={base+'/nguoi-dung/'+r.guestId}>Xem tài khoản khách →</Link>}
    <hr/><h3>Lịch sử trạng thái</h3>{r.history.length?<Timeline rows={[...r.history].reverse()} render={v=>statuses[v.toStatus||v.status]}/>:<Empty>Chưa ghi nhận lịch sử.</Empty>}
  </section>;
}
export function Inventory({item:r,done}){
  const [decision,setDecision]=useState(''),[stale,setStale]=useState(false);
  const load=useCallback(signal=>Promise.all([api.availability(r.roomTypeId,r.checkIn,r.checkOut,signal),
    api.bookings(false,signal,{home:r.homestayId,from:r.checkIn,to:r.checkOut})]),[r]);
  const accept=decision==='accepted';
  const past=r.checkIn<todayVN();
  const overlapping=rows=>rows.filter(b=>b.id!==r.id&&b.roomTypeId===r.roomTypeId&&['pending','accepted'].includes(b.status)&&b.checkIn<r.checkOut&&b.checkOut>r.checkIn);
  return <Data load={load}>{([stock,rows])=>{
    const overlaps=overlapping(rows);
    return <>
    <div className={'notice '+(stock.available<r.rooms?'err':'ok')}>{stock.available}/{stock.quantity} phòng trống trong kỳ · Cần {r.rooms} phòng</div>
    {overlaps.length>0&&<div className="rail sm"><b>{overlaps.length} yêu cầu khác trùng ngày</b>{overlaps.map(b=><Link className="between" key={b.id} to={'/quan-ly/yeu-cau/'+b.id}>#{b.id} · {b.guestName} <Badge status={b.status}/></Link>)}</div>}
    <div className="row panelbtn"><button className="btn primary" disabled={past||stock.available<r.rooms} onClick={()=>setDecision('accepted')}>Chấp nhận</button><button className="btn danger" onClick={()=>setDecision('rejected')}>Từ chối</button></div>
    {past&&<small className="muted">Đã qua ngày nhận phòng</small>}
    {decision&&<Action title={(accept?'Chấp nhận':'Từ chối')+' yêu cầu #'+r.id+'?'} label={accept?'Xác nhận chấp nhận':'Xác nhận từ chối'} reason={!accept} danger={!accept}
      description={r.guestName+' · '+r.roomName+' × '+r.rooms+' · '+dates(r)+'. Bạn không thể hoàn tác quyết định này.'}
      run={async v=>{try{await api.decide(r.id,decision,v.reason?.trim());}catch(e){if(e.status===409)setStale(true);throw e;}}}
      success={accept?'Đã chấp nhận yêu cầu.':'Đã từ chối yêu cầu.'} done={done} close={()=>{setDecision('');if(stale)done();}}/>}
  </>;}}</Data>;
}
