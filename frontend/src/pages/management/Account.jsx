import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertList, Avatar, MarkAll, roles, useAccount } from '../../components/AccountState';
import { useSession } from '../../components/Session';
import { changePassword, loginHistory, report, reports, updateAvatar, updateProfile } from '../../lib/store';
import { Action, Badge, Data, Empty, Field, I, Pages, Select, State, Table, Tabs, Title, date, ipName, money, time, useWorkspace } from './shared';

export function Alerts(){
  const {alerts}=useAccount();
  const [mode,setMode]=useState('all'),[page,setPage]=useState(1);
  const count=mode==='unread'?alerts.data?.unread:alerts.data?.data.length;
  return <><Title action={<MarkAll/>}>Thông báo</Title><section className="card">
    <Tabs active={mode} onChange={v=>{setMode(v);setPage(1);}} values={{all:'Tất cả',unread:'Chưa đọc'}} counts={alerts.data&&{all:alerts.data.data.length,unread:alerts.data.unread}}/>
    <AlertList onlyUnread={mode==='unread'} page={page}/>
    <Pages count={Math.min(count||0,100)} size={10} page={page} setPage={setPage}/>
    {alerts.data?.data.length===100&&<p className="pad muted">Hiển thị tối đa 100 thông báo gần nhất.</p>}
  </section></>;
}
export function Favorites(){
  const {savedList,toggle}=useAccount();
  const [area,setArea]=useState(''),[sort,setSort]=useState('');
  const rows=savedList.data||[];
  const shown=rows.filter(h=>!area||h.area===area);
  if(sort==='price')shown.sort((a,b)=>(a.price??Infinity)-(b.price??Infinity));
  if(sort==='rating')shown.sort((a,b)=>(b.rating||0)-(a.rating||0));
  return <><Title action={<><Select label="Khu vực" choices={Object.fromEntries(rows.filter(h=>h.area).map(h=>[h.area,h.area]))} value={area} onChange={setArea}/>
    <Select label="Sắp xếp" choices={{'':'Mới lưu nhất',price:'Giá thấp trước',rating:'Điểm cao trước'}} all={false} value={sort} onChange={setSort}/></>}>Yêu thích</Title>
    <State resource={savedList}>{()=>shown.length?<div className="grid g3">{shown.map(h=><article key={h.id} className={'card favorite '+(h.unavailable?'expired':'')}>
      {h.unavailable?<><div className="photo"/><span className="unavailable">Không còn hoạt động</span></>:<Link to={'/homestays/'+h.slug}>
        <img className="photo" src={h.image||'/images/guide-landscape.svg'} alt=""/>{h.areaPhoto&&<small className="area-photo">Ảnh khu vực</small>}
        <div className="favinfo rail"><div className="between"><h3>{h.name}</h3>{h.rating!=null&&<b className="num">★ {h.rating}</b>}</div>
          <div className="row tight muted sm"><I name="pin"/>{h.area}, Hà Giang</div><hr/><div className="between"><small>Giá tham khảo / đêm</small><b>{money(h.price)}</b></div>
        </div></Link>}
      <button className="love" aria-label={'Bỏ yêu thích '+(h.name||'homestay')} onClick={()=>toggle(h)}><I name="heart"/></button>
    </article>)}</div>:<Empty icon="heart">Chưa có homestay phù hợp.</Empty>}</State></>;
}
export const reasons={spam:'Spam',sai_thong_tin:'Sai thông tin',ngon_tu:'Ngôn từ không phù hợp',lua_dao:'Lừa đảo',khac:'Khác'};
const targets={review:'Đánh giá',message:'Tin nhắn',homestay:'Homestay'};
export function ReportButton({type,id}){
  const [open,setOpen]=useState(false);
  const {user}=useSession(),location=useLocation(),navigate=useNavigate();
  return <><button type="button" className="link report-link" onClick={()=>user?setOpen(true):navigate('/dang-nhap',{state:{from:location.pathname+location.search}})}><I name="flag"/>Báo cáo</button>
    {open&&<Action title={'Báo cáo '+targets[type].toLowerCase()} label="Gửi báo cáo" close={()=>setOpen(false)} success="Đã gửi báo cáo."
      validate={v=>v.reason==='khac'&&!v.description.trim()?{description:'Vui lòng mô tả khi chọn lý do khác.'}:{}}
      run={v=>report({...v,targetType:type,targetId:id})}>
      {errors=><><Field name="reason" label="Lý do *" as="select">{Object.entries(reasons).map(([k,v])=><option key={k} value={k}>{v}</option>)}</Field>
        <Field name="description" label="Mô tả (bắt buộc nếu chọn Khác)" required={false} as="textarea" maxLength={1000} rows={4} error={errors.description}/></>}
    </Action>}</>;
}
export const reportTone={new:'pending',processing:'pending',resolved:'accepted',dismissed:'cancelled'};
export const reportStates={new:'Mới',processing:'Đang xử lý',resolved:'Đã xử lý',dismissed:'Bác bỏ'};
export function Reports(){
  const [status,setStatus]=useState('');
  return <><Title>Báo cáo đã gửi</Title><section className="card">
    <div className="cardhead between wrap"><h2>Lịch sử báo cáo</h2><Select label="Trạng thái" choices={reportStates} value={status} onChange={setStatus}/></div>
    <Data load={reports}>{rows=><Table rows={rows.filter(r=>!status||r.status===status)} empty="Chưa có báo cáo phù hợp. Bạn có thể báo cáo từ homestay, đánh giá hoặc tin nhắn."
    columns={[[ 'Loại',r=>targets[r.targetType],'num'],['Nội dung',r=><><b>{r.targetName||'#'+r.targetId}</b><small>{r.description}</small></>],['Lý do',r=>reasons[r.reason]],['Ngày',r=>time(r.createdAt),'num'],['Trạng thái',r=><Badge status={reportTone[r.status]}>{reportStates[r.status]||r.status}</Badge>],['Kết quả',r=>r.resolution||'—']]}/>}</Data>
  </section></>;
}
export function Profile(){
  const {user,setUser}=useSession();
  const {base,notify}=useAccount();
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function save(fn){
    if(busy)return;
    setBusy(true);setError('');
    try{setUser(await fn());notify('Đã cập nhật hồ sơ.');}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const input=useRef(null);
  return <><Title action={<Link className="btn" to={base+'/bao-mat'}><I name="lock"/>Bảo mật</Link>}>Hồ sơ</Title>
    {error&&<p className="notice err" role="alert">{error}</p>}
    <div className="grid profilelayout start"><section className="card pad stack"><h2>Ảnh đại diện</h2>
      <div className="profilephoto tc rail"><Avatar size="huge" name={user.name} src={user.avatar}/><div><h2>{user.name}</h2><small>{roles[user.role]}</small></div>
        <input ref={input} type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={e=>{const file=e.target.files[0];e.target.value='';if(file)save(()=>updateAvatar(file));}}/>
        <button className="btn" disabled={busy} onClick={()=>input.current.click()}><I name="camera"/>Đổi ảnh</button><small>JPG, PNG hoặc WebP · Tối đa 5 MB</small>
      </div></section>
      <section className="card pad stack"><div className="between wrap"><h2>Thông tin cá nhân</h2><Badge status="accepted">Hoạt động</Badge></div>
        <form className="form" key={user.name+user.phone} onSubmit={e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));save(()=>updateProfile(v));}}>
          <Field label="Họ tên *" name="name" defaultValue={user.name} maxLength={100}/>
          <Field label="Email · Chỉ xem" name="email" defaultValue={user.email} disabled/>
          <Field label="Số điện thoại" name="phone" type="tel" defaultValue={user.phone||''} required={false}/>
          <div className="grid"><Field name="role" label="Vai trò" disabled defaultValue={roles[user.role]}/><Field name="created" label="Ngày tạo" disabled defaultValue={date(user.createdAt)}/></div>
          <div className="row end"><button type="reset" className="btn" onClick={()=>setError('')}>Huỷ</button><button disabled={busy} className="btn primary">Lưu thay đổi</button></div>
        </form>
      </section>
    </div></>;
}
function Password({label,name,onChange,hint}){
  const [visible,show]=useState(false);
  return <label>{label}<span className="password"><input type={visible?'text':'password'} required name={name} aria-describedby={hint?name+'-hint':undefined} maxLength={128} autoComplete={name==='currentPassword'?'current-password':'new-password'} onChange={onChange}/>
    <button type="button" aria-label={(visible?'Ẩn ':'Hiện ')+label} onClick={()=>show(!visible)}><I name="eye"/></button></span>
    {hint&&<small id={name+'-hint'}>{hint}</small>}</label>;
}
export function Security(){
  const {base,guest,changed}=useWorkspace();
  const [confirm,setConfirm]=useState(null),[error,setError]=useState(''),[length,setLength]=useState(0);
  const [page,setPage]=useState(1);
  const form=useRef(null);
  return <><Title action={<Link className="btn" to={base+(guest?'/ho-so':'/tai-khoan')}><I name="user"/>Hồ sơ</Link>}>Bảo mật</Title>
    <div className="grid security start"><section className="card pad stack"><h2>Đổi mật khẩu</h2>
      <form ref={form} className="form" onChange={()=>setError('')} onSubmit={e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));if(v.newPassword!==v.repeat)return setError('Mật khẩu nhập lại chưa khớp.');setConfirm(v);}}>
        <Password name="currentPassword" label="Mật khẩu hiện tại"/><Password name="newPassword" label="Mật khẩu mới" onChange={e=>setLength(e.target.value.length)}
          hint={`8–128 ký tự, có cả chữ và số · Đã nhập ${length} ký tự`}/>
        <Password name="repeat" label="Nhập lại mật khẩu mới"/>
        {error&&<p className="notice err" role="alert">{error}</p>}
        <p className="notice">Các thiết bị khác sẽ bị đăng xuất sau khi bạn đổi mật khẩu.</p><button className="btn primary">Đổi mật khẩu</button>
      </form></section>
      <section className="card"><div className="between cardhead wrap"><h2>Lịch sử đăng nhập</h2><small>20 lần gần nhất</small></div>
        <Data load={loginHistory}>{rows=><><Table className="login-history" rows={rows.slice((page-1)*8,page*8)} empty="Chưa có lịch sử đăng nhập." columns={[[ 'Thời gian',r=>time(r.at),'num'],['IP',r=>ipName(r.ip)],['Kết quả',r=><Badge status={r.success?'accepted':'rejected'}>{r.success?'Thành công':'Thất bại'}</Badge>]]}/><Pages count={rows.length} page={page} setPage={setPage}/></>}</Data>
      </section></div>
    {confirm&&<Action title="Đổi mật khẩu?" label="Xác nhận đổi" description="Bạn sẽ cần mật khẩu mới cho lần đăng nhập sau." run={()=>changePassword(confirm)} success="Đã đổi mật khẩu." close={()=>setConfirm(null)} done={()=>{form.current.reset();setLength(0);changed();}}/>}
  </>;
}
