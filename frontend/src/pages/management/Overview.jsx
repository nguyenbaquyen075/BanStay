import { Fragment, useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { RecentlyViewed } from '../StayLists';
import { useAccount } from '../../components/AccountState';
import { management as api, listMyRequests, ownerReviews } from '../../lib/store';
import { displayDate, shiftDate, statuses, todayVN } from '../../lib/booking';
import useResource from '../../api/useResource';
import { withPhoto } from '../../lib/areaPhoto';
import { countBy, exportBookings, occupancy, percent } from '../../lib/dashboard';
import SeasonBanner from './SeasonBanner';
import { Action, Badge, Data, Field, Empty, I, Metrics, Panel, Person, Select, State, Table, Title, date, dates, homeStates, money, nights, options, time, utc, useWorkspace, today } from './shared';

const colors={pending:'#f0c669',accepted:'#74b296',rejected:'#dd8b80',cancelled:'#d0d2d7'};
const weekdays=['T2','T3','T4','T5','T6','T7','CN'];
const monday=day=>shiftDate(day,-((new Date(day).getUTCDay()+6)%7));
const first=day=>day.slice(0,7)+'-01';
function monthOffset(day,delta){
  const d=new Date(first(day));d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,10);
}
const days=(start,n)=>Array.from({length:n},(_,i)=>shiftDate(start,i));
const upcoming=rows=>rows.filter(r=>r.status==='accepted'&&r.checkIn>=todayVN()).sort((a,b)=>a.checkIn.localeCompare(b.checkIn));
function CSV({rows}){
  return <button className="btn" disabled={!rows.length} onClick={()=>exportBookings(rows)}><I name="download"/>Xuất CSV</button>;
}
function Donut({counts,title}){
  const total=Object.values(counts).reduce((s,n)=>s+n,0);
  let offset=0,before=0;
  return <Panel title={title} className="chart"><div className="row donut">
    <div className="ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" fill="none" stroke="#ecebec" strokeWidth="17"/>
      {Object.keys(statuses).map(key=>{
        const length=100*(counts[key]||0)/(total||1),start=offset;offset+=length;
        return <circle key={key} cx="50" cy="50" r="41" fill="none" stroke={colors[key]} strokeWidth="17" pathLength="100" strokeDasharray={length+' 100'} strokeDashoffset={-start} transform="rotate(-90 50 50)"/>;
      })}
      {Object.keys(statuses).map(key=>{
        const share=(counts[key]||0)/(total||1),angle=2*Math.PI*(before+share/2);before+=share;
        // Lát mỏng hơn 3% không đủ chỗ cho chữ, số đã có ở chú thích bên cạnh.
        return share>=.03&&<text key={key} x={50+41*Math.sin(angle)} y={50-41*Math.cos(angle)} dy=".35em" className={key}>{Math.round(share*100)}%</text>;
      })}</svg><div className="ringtotal"><div className="value">{total}</div><small>Yêu cầu</small></div></div>
    <div className="rail">{Object.entries(statuses).map(([k,v])=><div key={k} className="between xs"><div className="row tight"><i className="swatch" style={{background:colors[k]}}/>{v}</div><b>{counts[k]||0}</b></div>)}</div>
  </div></Panel>;
}
// [màu ô biểu tượng, màu số đếm]
const tones={home:['rose','gold'],flag:['rose','rose'],star:['gold','iris'],lock:['iris','blue'],clock:['gold','gold'],calendar:['blue','blue'],arrow:['iris','iris'],chat:['rose','rose']};
function Tasks({items,children}){
  return <section className="card pad tasks-card"><h2>Cần xử lý</h2><div className="tasks">{items.map(([icon,label,n,path])=><Link key={label} className="task" to={path}><span className={'tile '+tones[icon][0]}><I name={icon}/></span><span className="grow">{label}</span><b className={n>0?tones[icon][1]:''}>{n}</b><I name="right"/></Link>)}</div>{children}</section>;
}
function Recent({rows}){
  const {base,guest}=useWorkspace();
  return <section className="card"><div className="cardhead between"><h2>Yêu cầu gần đây</h2><Link className="link" to={base+'/yeu-cau'}>Xem tất cả <I name="right"/></Link></div>
    <Table rows={rows.slice(0,6)} emptyIcon={guest?'document':undefined} empty="Chưa có yêu cầu đặt chỗ." columns={[
      ['Mã',r=><Link className="code" to={base+'/yeu-cau/'+r.id}>#{r.id}</Link>],
      ...(guest?[['Homestay',r=><Person src={r.image} name={r.homestayName} sub={r.area}/>],['Loại phòng',r=>r.roomName],['Tổng tham khảo',r=>money(r.total),'num']]:[['Khách',r=><Person name={r.guestName}/>,'guest-name'],['Homestay / loại phòng',r=><><b>{r.homestayName}</b><small>{r.roomName}</small></>]]),
      ['Ngày lưu trú',dates,'num'],['Số khách',r=>r.guests],['Trạng thái',r=><Badge status={r.status}/>],
      ['',r=><Link className="link" aria-label={'Xem yêu cầu '+r.id} to={base+'/yeu-cau/'+r.id}><I name="right"/></Link>]
    ]}/>
  </section>;
}
const weekday=day=>new Date(day).toLocaleDateString('vi-VN',{weekday:'long',timeZone:'UTC'});
function countdown(day){
  const left=(Date.parse(day)-Date.parse(todayVN()))/86400000;
  return left===0?'Nhận phòng hôm nay':left===1?'Nhận phòng ngày mai':'Còn '+left+' ngày';
}
// Hành trình của một chuyến đã được chấp nhận, lấy mốc thật từ lịch sử trạng thái.
function Journey({trip}){
  const at=status=>trip.history?.findLast(h=>h.status===status)?.at;
  const steps=[['Gửi yêu cầu',at('pending')],['Chủ nhà chấp nhận',at('accepted')],['Nhận phòng',null,displayDate(trip.checkIn)],['Đánh giá',null,'Sau khi trả phòng']];
  return <ol className="journey">{steps.map(([label,done,note],i)=><li key={label} className={i<2?'done':i===2?'next':''} aria-current={i===2?'step':undefined}>
    <span className="journey-dot">{i<2?<I name="check"/>:i+1}</span><b>{label}</b><small>{note||(done?date(done):'')}</small></li>)}</ol>;
}
function GuestOverview({rows,unread}){
  const {base,savedList}=useAccount();
  const trips=upcoming(rows),trip=trips[0];
  const waiting=rows.filter(r=>r.status==='pending'),toReview=rows.filter(r=>r.canReview);
  const more=list=>list.length?list[0].homestayName+(list.length>1?' và '+(list.length-1)+' nơi khác':''):null;
  return <><Metrics items={[[ 'clock','Yêu cầu chờ xử lý',waiting.length,base+'/yeu-cau?status=pending',more(waiting)||'Không có yêu cầu nào đang chờ','yeu-cau'],['calendar','Chuyến sắp tới',trips.length,base+'/yeu-cau?status=accepted&arrival=next',trip?countdown(trip.checkIn)+' · '+trip.homestayName:'Chưa có chuyến nào','nguoi-dung'],['chat','Tin nhắn chưa đọc',unread,base+'/tin-nhan',unread>0?'Từ chủ homestay':'Bạn đã đọc hết','buu-thiep'],['star','Chờ đánh giá',toReview.length,base+'/danh-gia',more(toReview)||'Không có chuyến nào chờ','nha']]}/>
    <div className="grid split"><section className="card"><div className="cardhead between wrap"><h2>Chuyến sắp tới</h2>{trip&&<div className="row tight"><b className="countdown">{countdown(trip.checkIn)}</b><Badge status="accepted"/></div>}</div>
      {trip?<div className="grid trip"><img className="photo" src={trip.image||'/images/guide-landscape.svg'} alt=""/><div className="rail">
        <Link to={base+'/yeu-cau/'+trip.id}><h2>{trip.homestayName}</h2></Link>
        <div className="between sm">{trip.area&&<span className="row tight"><I name="pin"/>{trip.area}, Hà Giang</span>}<Link className="link" to={'/homestays/'+trip.slug+'#vi-tri'}>Xem bản đồ</Link></div>
        <div className="stay-dates">{[['Nhận phòng',trip.checkIn],['Trả phòng',trip.checkOut]].map(([label,day])=><div key={label}><small>{label}</small><b>{displayDate(day)}</b><small>{weekday(day)}</small></div>)}</div>
        <div className="kv"><span>Loại phòng</span><b>{trip.roomName}</b><span>Lưu trú</span><b>{nights(trip)} đêm · {trip.guests} khách</b><span>Tổng tham khảo</span><b>{money(trip.total)}</b></div><hr/>
        <Person name={trip.ownerName||'Chủ homestay'} sub={['Chủ homestay',trip.hotline||trip.ownerEmail].filter(Boolean).join(' · ')}/><div className="row wrap">
          <Link className="btn primary" to={base+'/yeu-cau/'+trip.id}>Xem chi tiết</Link>
          <Link className="btn" to={base+'/tin-nhan?homestay='+trip.slug}><I name="chat"/>Nhắn tin</Link></div>
      </div><Journey trip={trip}/></div>:<Empty icon="calendar">Chưa có chuyến sắp tới.</Empty>}
    </section><Panel title="Homestay yêu thích" className="saved" action={<Link className="link" to={base+'/yeu-thich'}>Xem tất cả <I name="right"/></Link>}>
      <State resource={savedList}>{homes=>homes.length?homes.slice(0,7).map(h=>h.unavailable?<small key={h.id}>Không còn hoạt động</small>:<Link key={h.id} className="between" to={'/homestays/'+h.slug}><Person name={h.name} sub={h.area} src={h.image}/><span className="saved-price"><b>{money(h.price)}</b>{h.rating!=null&&<small>★ {h.rating}</small>}</span></Link>):<Empty icon="heart">Chưa lưu homestay nào.</Empty>}</State>
    </Panel></div><RecentlyViewed compact/><Recent rows={rows}/></>;
}
function Arrows({onMove,children}){
  return <div className="row sm"><button className="btn square" aria-label="Trước" onClick={()=>onMove(-1)}><I name="left"/></button>{children}<button className="btn square" aria-label="Sau" onClick={()=>onMove(1)}><I name="right"/></button></div>;
}
function Week({homes,rows,day,setDay}){
  const start=monday(day),week=days(start,7),today=todayVN();
  const types=homes.flatMap(h=>h.roomTypes.map(r=>({...r,home:h.name})));
  // Phòng có khách xếp trước để tuần vắng không bị lấp bởi các dòng trống.
  const lanes=types.flatMap(type=>{
    const bookings=rows.filter(r=>r.roomTypeId===type.id&&['accepted','pending'].includes(r.status)&&r.checkIn<=week[6]&&r.checkOut>start);
    const groups=[[]];
    for(const b of bookings){
      const lane=groups.find(g=>g.every(other=>other.checkOut<=b.checkIn||b.checkOut<=other.checkIn));
      if(lane)lane.push(b);else groups.push([b]);
    }
    return groups.map(items=>({type,items}));
  }).sort((a,b)=>b.items.length-a.items.length);
  const shown=lanes.slice(0,Math.max(9,lanes.filter(l=>l.items.length).length)),empty=lanes.length-shown.length;
  return <section className="card pad weekcard">
    <div className="between wrap"><h2>Lịch phòng</h2><div className="row wrap"><input type="month" aria-label="Tháng trên lịch phòng" className="choice" value={day.slice(0,7)} onChange={e=>{if(e.target.value)setDay(e.target.value+'-01');}}/><Arrows onMove={n=>setDay(shiftDate(day,n*7))}><b>{dates({checkIn:start,checkOut:week[6]})}</b></Arrows></div></div>
    {lanes.length?<div className="week-scroll"><div className="week" style={{gridTemplateRows:'42px repeat('+shown.length+', 48px)'}}>
      <div className="day room">Loại phòng</div>{week.map((d,i)=><div key={d} className={'day '+(d===today?'today':'')}>{weekdays[i]} <b>{+d.slice(-2)}</b></div>)}
      {shown.map(({type,items},i)=><Fragment key={i}><div className="room"><span>{type.name}<small>{type.home}</small></span></div>
        {week.map(d=><div key={d} className={d===today?'now':''}/>)}
        {items.map(b=><Link key={b.id} to={'/quan-ly/yeu-cau/'+b.id} className={'bar '+(b.status==='accepted'?'reserved':'pending')} title={b.guestName+' · '+dates(b)} style={{gridRow:(i+2)+' / '+(i+3),gridColumn:(Math.max(0,week.indexOf(b.checkIn))+2)+' / '+(b.checkOut>week[6]?9:week.indexOf(b.checkOut)+2)}}>{b.guestName}</Link>)}
      </Fragment>)}
    </div></div>:<Empty>Thêm loại phòng để xem lịch.</Empty>}
    <div className="between wrap"><div className="legend wrap"><span className="row tight"><i className="swatch reserved"/>Đã chấp nhận</span><span className="row tight"><i className="swatch pending"/>Chờ xử lý</span>{empty>0&&<span>{empty} loại phòng khác chưa có khách</span>}</div><Link className="link" to="/quan-ly/lich-phong">Xem lịch phòng <I name="right"/></Link></div>
  </section>;
}
function OwnerOverview({homes,rows,unread,reviews}){
  const [day,setDay]=useState(todayVN);
  const pending=rows.filter(r=>r.status==='pending').sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const next=upcoming(rows),rejected=homes.filter(h=>h.status==='rejected');
  const guests=next.filter(r=>r.checkIn<shiftDate(todayVN(),7)).reduce((n,r)=>n+r.guests,0);
  const arrivals=key=>rows.filter(r=>r.status==='accepted'&&r[key]===todayVN()).reduce((n,r)=>n+r.guests,0);
  return <><SeasonBanner date={today()} action={<Link className="btn primary" to="/quan-ly/homestay/tao"><I name="plus"/>Thêm homestay</Link>}>Tổng quan</SeasonBanner>
    <Metrics items={[[ 'home','Homestay của tôi',homes.length,'/quan-ly/homestay',homes.reduce((n,h)=>n+h.roomTypes.reduce((m,r)=>m+r.quantity,0),0)+' phòng','nha'],['clock','Yêu cầu chờ xử lý',pending.length,'/quan-ly/yeu-cau?status=pending',pending.length?'Chờ lâu nhất từ '+time(pending[0].createdAt):'Đã xử lý hết','yeu-cau'],['users','Khách sắp đến',guests,'/quan-ly/yeu-cau?status=accepted&arrival=next&to='+shiftDate(todayVN(),6),next.length?'Trong 7 ngày · gần nhất '+displayDate(next[0].checkIn).slice(0,5):'Trong 7 ngày tới','nguoi-dung'],['chat','Tin nhắn chưa đọc',unread,'/quan-ly/tin-nhan',unread>0?'Khách đang chờ trả lời':'Đã trả lời hết','buu-thiep']]}/>
    <div className="grid split"><Week {...{day,setDay,homes,rows}}/><div className="stack"><Tasks items={[[ 'clock','Yêu cầu chờ xử lý',pending.length,'/quan-ly/yeu-cau?status=pending'],['calendar','Khách nhận phòng hôm nay',arrivals('checkIn'),'/quan-ly/lich-phong'],['arrow','Khách trả phòng hôm nay',arrivals('checkOut'),'/quan-ly/lich-phong'],['star','Đánh giá chưa phản hồi',reviews.filter(r=>!r.reply).length,'/quan-ly/danh-gia'],['chat','Tin nhắn chưa đọc',unread,'/quan-ly/tin-nhan']]}>
      {rejected.map(h=><Link key={h.id} className="notice err" to={'/quan-ly/homestay/'+h.id}>{h.name} · {h.reason||'Bị từ chối, cần sửa'}</Link>)}
    </Tasks>
    <Panel title="Khách sắp đến" className="arrivals">{next.length?next.slice(0,3).map(r=><Link className="between" key={r.id} to={'/quan-ly/yeu-cau/'+r.id}><Person name={r.guestName} sub={r.homestayName}/><span className="arrival-date"><b>{displayDate(r.checkIn).slice(0,5)}</b><small>{nights(r)} đêm · {r.guests} khách</small></span></Link>):<Empty>Chưa có khách sắp đến.</Empty>}</Panel>
    </div></div><Recent rows={rows}/>
  </>;
}
function AdminOverview({homes,stats,users,areas,latest}){
  const {notify}=useAccount();
  const pending=homes.filter(h=>h.status==='pending');
  const counts=countBy(homes,'areaId');
  const requests=Object.values(stats.bookings).reduce((a,b)=>a+b,0);
  async function download(){
    try{exportBookings(await api.bookings(true));}catch(e){notify(e.message,true);}
  }
  return <><SeasonBanner date={today()} action={<button className="btn" disabled={!requests} onClick={download}><I name="download"/>Xuất CSV</button>}>Tổng quan</SeasonBanner>
    <Metrics items={[[ 'user','Người dùng',users.total,'/quan-tri/nguoi-dung',(stats.users.guest||0)+' khách · '+(stats.users.owner||0)+' chủ · '+(stats.users.admin||0)+' quản trị','nguoi-dung'],['home','Homestay',homes.length,'/quan-tri/kiem-duyet?status=',pending.length+' chờ duyệt','nha'],['calendar','Yêu cầu đặt chỗ',requests,'/quan-tri/yeu-cau',(stats.bookings.pending||0)+' chờ xử lý','yeu-cau'],['flag','Báo cáo vi phạm mới',stats.reports?.new||0,'/quan-tri/bao-cao-vi-pham',(stats.reports?.processing||0)+' đang xử lý','vi-pham']]}/>
    <div className="grid admincharts"><Donut counts={stats.bookings} title="Yêu cầu theo trạng thái"/>
      <Panel title="Homestay theo khu vực" className="regions"><div className="rail">{areas.map(a=><div className="row sm" key={a.id}><span className="area-name">{a.name}</span><div className="track grow"><span style={{width:100*(counts[a.id]||0)/Math.max(1,...Object.values(counts))+'%'}}/></div><b>{counts[a.id]||0}</b></div>)}</div></Panel>
      <Tasks items={[[ 'home','Homestay chờ duyệt',pending.length,'/quan-tri/kiem-duyet?status=pending'],['flag','Báo cáo vi phạm mới',stats.reports?.new||0,'/quan-tri/bao-cao-vi-pham'],['star','Đánh giá bị báo cáo',stats.reportedReviews||0,'/quan-tri/danh-gia'],['lock','Tài khoản bị khoá',users.locked,'/quan-tri/nguoi-dung']]}/>
    </div><section className="card"><div className="cardhead between wrap"><h2>Homestay chờ kiểm duyệt</h2><Link className="link" to="/quan-tri/kiem-duyet?status=pending">Xem tất cả <I name="right"/></Link></div>
      {pending.length?<ul className="queue">{pending.slice(0,4).map(withPhoto).map(h=><li key={h.id}>
        <div className="queue-photo"><img src={h.image} alt=""/>{h.areaPhoto&&<small className="area-photo">Ảnh khu vực</small>}</div>
        <div className="queue-info"><b>{h.name}</b><span><I name="pin"/>{h.area}</span><span><I name="user"/>{h.ownerName}</span>
          <div className="between wrap"><span className="queue-state"><I name="clock"/>{homeStates.pending}</span>
            <Link className="btn" to={'/quan-tri/kiem-duyet/'+h.id} aria-label={'Xem hồ sơ '+h.name}>Xem hồ sơ<I name="arrow"/></Link></div></div>
      </li>)}</ul>:<Empty>Không có homestay chờ kiểm duyệt.</Empty>}
    </section><Recent rows={latest.data}/></>;
}
export function Overview(){
  const {admin,guest,owner,base}=useWorkspace();
  const {unread}=useAccount();
  const load=useCallback(async signal=>{
    const [rows,homes,reviews,stats,users,areas,latest]=await Promise.all([
      guest?listMyRequests(signal):!admin&&api.bookings(false,signal),!guest&&api.homes(admin,signal),owner&&ownerReviews(signal),admin&&api.stats(signal),admin&&api.userPage({limit:1},signal).then(r=>r.counts),admin&&api.areas(signal),admin&&api.bookingPage(true,{limit:6},signal)
    ]);
    return {rows,homes,reviews,stats,users,areas,latest};
  },[admin,guest,owner]);
  const Page=admin?AdminOverview:guest?GuestOverview:OwnerOverview;
  const data=useResource(load);
  // Nút trên tranh của chủ nhà và quản trị cần dữ liệu; lúc đang tải vẫn hiện tranh để trang không giật.
  return <>{(guest||data.loading||data.error)&&<SeasonBanner date={today()} action={guest&&<Link className="btn" to={base+'/yeu-cau'}><I name="document"/>Xem yêu cầu</Link>}>Tổng quan</SeasonBanner>}
    <State resource={data}>{values=><Page {...values} unread={unread.data??'—'}/>}</State></>;
}

const loadOwner=signal=>Promise.all([api.homes(false,signal),api.bookings(false,signal)]);
export function Calendar(){
  const [day,setDay]=useState(todayVN),[homeId,setHome]=useState(''),[roomId,setRoom]=useState(''),[week,setWeek]=useState(false);
  return <><Title action={<><input className="choice" aria-label="Chọn tháng" type="month" value={day.slice(0,7)} onChange={e=>{if(e.target.value)setDay(e.target.value+'-01');}}/></>}>Lịch phòng</Title>
    <Data load={loadOwner}>{([homes,rows])=>{
      const home=homes.find(h=>String(h.id)===homeId)||homes[0];
      const room=home?.roomTypes.find(r=>String(r.id)===roomId)||home?.roomTypes[0];
      return <><div className="card filter">
        {home&&<Select all={false} value={home.id} choices={options(homes)} label="Homestay" onChange={v=>{setHome(v);setRoom('');}}/>}
        {room&&<Select all={false} value={room.id} choices={options(home.roomTypes)} label="Loại phòng" onChange={setRoom}/>}
        <div className="grow"/><div className="seg">{['Tuần','Tháng'].map((v,i)=><button className={'btn '+(week===!i?'primary':'')} key={v} onClick={()=>setWeek(!i)}>{v}</button>)}</div>
      </div>{room?<Month {...{day,setDay,room,home,rows,week}}/>:<Empty><Link className="link" to={'/quan-ly/homestay/'+(home?.id||'tao')}>Thêm {home?'loại phòng':'homestay'} để xem lịch →</Link></Empty>}</>;
    }}</Data></>;
}
const blockReasons={bao_tri:'Bảo trì',dung_rieng:'Dùng riêng',khac:'Khác'};
function Month({day,setDay,room,home,rows,week}){
  const start=week?monday(day):monday(first(day)),end=week?shiftDate(start,7):shiftDate(monday(shiftDate(monthOffset(day,1),-1)),7);
  const [blocking,setBlocking]=useState(false),[unblock,setUnblock]=useState(null);
  const load=useCallback(signal=>Promise.all([api.availability(room.id,start,end,signal),api.blocks(room.id,signal)]),[room.id,start,end]);
  const bookings=rows.filter(r=>r.roomTypeId===room.id&&r.checkIn<=day&&day<r.checkOut);
  return <Data load={load}>{([stock,blocks],reload)=>{
    // Số phòng đã dùng gồm cả phòng bị chặn (máy chủ đã cộng vào khả dụng).
    const used=d=>stock.spans.find(s=>s.start<=d&&d<s.end)?.occupied||0;
    const blockedOn=d=>blocks.filter(b=>b.startDate<=d&&d<b.endDate);
    const booked = d => used(d) - blockedOn(d).reduce((total, block) => total + block.rooms, 0);
    return <div className="grid split start"><Panel title={week?dates({checkIn:start,checkOut:shiftDate(start,6)}):'Tháng '+day.slice(5,7)+'/'+day.slice(0,4)} action={<Arrows onMove={n=>setDay(week?shiftDate(day,n*7):monthOffset(day,n))}><button className="btn mini" onClick={()=>setDay(todayVN())}>Hôm nay</button></Arrows>}>
      <div className="month">{weekdays.map(w=><div key={w} className="weekday">{w}</div>)}{days(start,(Date.parse(end)-Date.parse(start))/86400000).map(d=><button key={d} className={'date '+(!week&&first(d)!==first(day)?'other':used(d)===stock.quantity?'full':booked(d)?'occupied':'')+(blockedOn(d).length?' blocked':'')+(d===day?' chosen':'')} onClick={()=>setDay(d)} aria-label={displayDate(d)+', đã nhận '+booked(d)+'/'+stock.quantity+' phòng, còn '+(stock.quantity-used(d))}><b>{+d.slice(-2)}</b><small>{booked(d)}/{stock.quantity}<span> phòng</span></small></button>)}</div>
      <div className="legend wrap">Đã nhận / tổng số phòng <span className="row tight"><i className="swatch empty"/>Trống</span><span className="row tight"><i className="swatch occupied"/>Có khách</span><span className="row tight"><i className="swatch full"/>Kín phòng</span><span className="row tight"><i className="swatch blocked"/>Bị chặn</span></div>
    </Panel><Panel title={displayDate(day)} action={<Badge status={used(day)===stock.quantity?'rejected':'accepted'}>{used(day)===stock.quantity?'Kín phòng':'Còn phòng'}</Badge>}>
      <div className="soft"><b>{home.name}</b><p>{room.name} · Đã nhận {booked(day)}/{stock.quantity} phòng · Còn {stock.quantity-used(day)} phòng</p></div>
      <hr/><div className="between wrap"><h3>Ngày bị chặn</h3><button className="btn mini" onClick={()=>setBlocking(true)}>Chặn ngày</button></div>
      {blockedOn(day).length?blockedOn(day).map(b=><div key={b.id} className="between sm"><span>{dates({checkIn:b.startDate,checkOut:b.endDate})} · {b.rooms} phòng · {blockReasons[b.reason]}{b.note?' · '+b.note:''}</span><button className="btn mini" onClick={()=>setUnblock(b)}>Bỏ chặn</button></div>):<small>Không chặn phòng trong ngày.</small>}
      {blocking&&<Action title={'Chặn ngày · '+room.name} label="Chặn ngày" close={()=>setBlocking(false)} done={reload} success="Đã chặn ngày."
        description="Phòng bị chặn không nhận yêu cầu mới trong khoảng ngày này (ngày kết thúc không tính)."
        validate={v=>!v.startDate||!v.endDate||v.endDate<=v.startDate?{endDate:'Ngày kết thúc phải sau ngày bắt đầu.'}:{}}
        run={v=>api.addBlock(room.id,{startDate:v.startDate,endDate:v.endDate,rooms:v.rooms,reason:v.reason,note:v.note.trim()})}>
        {errors=><><div className="grid g2"><Field type="date" name="startDate" label="Từ ngày *" defaultValue={day}/><Field type="date" name="endDate" label="Đến ngày *" defaultValue={shiftDate(day,1)} error={errors.endDate}/></div>
          <label className="mg-field">Số phòng chặn<select name="rooms" defaultValue="1">{Array.from({length:stock.quantity},(_,i)=><option key={i}>{i+1}</option>)}</select></label>
          <label className="mg-field">Lý do<select name="reason">{Object.entries(blockReasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
          <Field as="textarea" required={false} name="note" label="Ghi chú" rows={2} maxLength={500}/></>}
      </Action>}
      {unblock&&<Action title="Bỏ chặn ngày?" label="Bỏ chặn" close={()=>setUnblock(null)} done={reload} success="Đã bỏ chặn."
        description={dates({checkIn:unblock.startDate,checkOut:unblock.endDate})+' · '+unblock.rooms+' phòng sẽ nhận yêu cầu trở lại.'} run={()=>api.removeBlock(unblock.id)}/>}
      {['accepted','pending'].map(k=><Fragment key={k}><hr/><h3>{k==='accepted'?'Khách lưu trú':'Yêu cầu chờ xử lý'}</h3>
        {bookings.some(r=>r.status===k)?bookings.filter(r=>r.status===k).map(r=><Link key={r.id} className="between" to={'/quan-ly/yeu-cau/'+r.id}><Person name={r.guestName} sub={dates(r)+' · '+r.rooms+' phòng'}/><b className="code">#{r.id}</b></Link>):<small>Không có yêu cầu trong ngày.</small>}</Fragment>)}
    </Panel></div>;
  }}</Data>;
}

const vnDate=timestamp=>new Date(utc(timestamp)).toLocaleDateString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
function MonthlyChart({end,rows}){
  const months=Array.from({length:6},(_,i)=>monthOffset(end,i-5).slice(0,7));
  const groups=months.map(m=>countBy(rows.filter(r=>vnDate(r.createdAt).startsWith(m)),'status'));
  const max=Math.max(1,...groups.map(g=>Object.values(g).reduce((a,b)=>a+b,0)));
  return <Panel title="Yêu cầu theo tháng" action={<small>6 tháng đến {end.slice(5,7)}/{end.slice(0,4)}</small>}>
    <div className="bar-chart">{groups.map((group,i)=>{
      const total=Object.values(group).reduce((a,b)=>a+b,0);
      return <div className="bar-column" key={months[i]}><b>{total}</b>
        {Object.entries(statuses).map(([k,label])=><span key={k} title={label+' · '+(group[k]||0)} style={{background:colors[k],height:((group[k]||0)*80/max)+'%'}}/>)}<small>{months[i].split('-').reverse().join('/')}</small>
      </div>;
    })}</div>
    <div className="row wrap center">{Object.entries(statuses).map(([k,v])=><span key={k} className="row tight xs"><i className="swatch" style={{background:colors[k]}}/>{v}</span>)}</div>
  </Panel>;
}
function responseTime(rows){
  const values=rows.flatMap(r=>{
    const event=r.history.find(v=>['accepted','rejected'].includes(v.toStatus));
    return event?[Date.parse(utc(event.changedAt))-Date.parse(utc(r.createdAt))]:[];
  });
  return values.length?(values.reduce((a,b)=>a+b,0)/values.length/3600000).toLocaleString('vi-VN',{maximumFractionDigits:1})+' giờ':'—';
}
export function Activity(){
  const [from,setFrom]=useState(first(todayVN())),[to,setTo]=useState(shiftDate(monthOffset(todayVN(),1),-1));
  return <Data load={loadOwner}>{([homes,rows])=>{
    const valid=from&&to&&from<=to&&to<'9999-12-31';
    const period=rows.filter(r=>vnDate(r.createdAt)>=from&&vnDate(r.createdAt)<=to);
    const counts=countBy(period,'status');
    const end=shiftDate(to,1);
    const summary=homes.map(h=>{
      const group=period.filter(r=>r.homestayId===h.id);
      return {...h,total:group.length,counts:countBy(group,'status'),usage:occupancy(rows.filter(r=>r.homestayId===h.id),[h],from,end)};
    });
    return <><Title action={<><label className="row sm">Từ <input type="date" className="choice" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="row sm">đến <input type="date" className="choice" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label><CSV rows={valid?period:[]}/></>}>Báo cáo hoạt động</Title>
      {!valid?<p className="notice err">Vui lòng chọn khoảng ngày hợp lệ.</p>:<>
        <Metrics items={[[ 'document','Yêu cầu',period.length,,(counts.pending||0)+' đang chờ xử lý'],['graph','Tỷ lệ chấp nhận',percent(counts.accepted||0,period.length),,(counts.accepted||0)+' trên '+period.length+' yêu cầu'],['bed','Công suất phòng',occupancy(rows,homes,from,end),,'Đêm có khách trong kỳ'],['clock','Phản hồi trung bình',responseTime(period),,'Từ lúc khách gửi yêu cầu']]}/>
        <div className="grid reports"><MonthlyChart rows={rows} end={to}/><Donut counts={counts} title="Trạng thái yêu cầu"/></div>
        <section className="card"><div className="cardhead"><h2>Hoạt động theo homestay</h2></div><Table rows={summary} columns={[[ 'Homestay',h=><Person name={h.name} sub={h.area} home src={h.image}/>],['Yêu cầu',h=>h.total],['Chấp nhận',h=>h.counts.accepted||0],['Từ chối',h=>h.counts.rejected||0],['Huỷ',h=>h.counts.cancelled||0],['Công suất',h=>h.usage],['Đánh giá',h=>h.rating??'—']]}/></section>
        <p className="sm muted">Tỷ lệ chấp nhận tính trên tất cả yêu cầu gửi trong kỳ. Công suất tính theo số đêm phòng đã nhận trong kỳ trên tổng số đêm phòng theo số lượng hiện tại. Thời gian phản hồi tính đến lần chấp nhận hoặc từ chối đầu tiên.</p>
      </>}
    </>;
  }}</Data>;
}
