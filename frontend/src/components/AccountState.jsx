import { createContext, useCallback, useContext, useEffect, useRef, useState, startTransition } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { favorites, mergeFavorites, setFavorite, notifications, readNotification, readAllNotifications, management, siteSettings, logout, isStatic } from '../lib/store';
import { compareKey, comparison, toggleComparison } from '../lib/stayLists';
import { useSession } from './Session';
import Icon from './Icon';
import useResource from '../api/useResource';
import { displayTime } from '../lib/booking';
import { seasonOf } from '../lib/season';

const Account = createContext(null);
export const useAccount = () => useContext(Account);
// Mùa do quản trị viên chọn, mặc định theo tháng. Thêm ?mua=xuan|ha|thu|dong để xem trước mùa khác.
export function useSeason(){
  const [params]=useSearchParams();
  return seasonOf(new Date().getMonth()+1,params.get('mua'),useAccount().season);
}
export const bases = {guest:'/tai-khoan',owner:'/quan-ly',admin:'/quan-tri'};
export const roles = {guest:'Khách hàng',owner:'Chủ homestay',admin:'Quản trị viên'};
const seasonKey='banstay.season';
function lastSeason(){
  try{return localStorage.getItem(seasonKey);}catch{return null;}
}
const key='hagiang-favorites';
function localSaved(){
  try {
    const data=JSON.parse(localStorage.getItem(key));
    return data && typeof data==='object' ? data : {};
  } catch {return {};}
}
export function AccountProvider({children}){
  const {user}=useSession();
  const [toast,setToast]=useState(null);
  const notify=useCallback((message,error=false)=>setToast({message,error}),[]);
  useEffect(()=>{
    if(!toast)return;
    const timeout=setTimeout(()=>setToast(null),4500);
    return ()=>clearTimeout(timeout);
  },[toast]);
  const [compared,setCompared]=useState(comparison);
  function compare(slug){
    let next;
    try{next=slug?toggleComparison(compared,slug):[];}
    catch(err){notify(err.message,true);return;}
    setCompared(next);
    try{localStorage.setItem(compareKey,JSON.stringify(next));}
    catch{notify('Không lưu được danh sách so sánh trên trình duyệt.',true);}
  }
  useEffect(()=>{
    const sync=e=>{if(!e.key||e.key===compareKey)setCompared(comparison());};
    window.addEventListener('storage',sync);
    return ()=>window.removeEventListener('storage',sync);
  },[]);
  const [local,setLocal]=useState(localSaved);
  const id=user?.id, role=user?.role;
  const loadSaved=useCallback(async signal=>{
    if(!id)return [];
    const slugs=Object.keys(localSaved());
    for(let i=0;i<slugs.length;i+=200){
      if(signal.aborted)return [];
      await mergeFavorites(slugs.slice(i,i+200));
    }
    if(slugs.length&&!signal.aborted){
      localStorage.removeItem(key);
      setLocal({});
    }
    return favorites(signal);
  },[id]);
  const savedList=useResource(loadSaved);
  const saved=id?Object.fromEntries((savedList.data||[]).filter(h=>h.slug).map(h=>[h.slug,h.name])):local;
  const changing=useRef(new Set());
  async function toggle(h){
    if(!id){
      const next={...local};
      if(next[h.slug])delete next[h.slug];else next[h.slug]=h.name;
      setLocal(next);
      try{ localStorage.setItem(key,JSON.stringify(next)); }catch{notify('Không lưu được trên trình duyệt này.',true);}
      return;
    }
    if(changing.current.has(h.id)||savedList.loading||savedList.refreshing)return;
    if(savedList.error){savedList.retry();return notify(savedList.error.message,true);}
    changing.current.add(h.id);
    const add=!savedList.data.some(item=>item.id===h.id);
    try{await setFavorite(h.id,add);savedList.retry();notify(add?'Đã thêm vào yêu thích.':'Đã bỏ yêu thích.');}
    catch(err){notify(err.message,true);}
    finally{changing.current.delete(h.id);}
  }
  const alerts=useResource(useCallback(signal=>id?notifications(100,signal):Promise.resolve(null),[id]));
  const unread=useResource(useCallback(signal=>id&&role!=='admin'?management.unread(signal):Promise.resolve(0),[id,role]));
  const settings=useResource(siteSettings);
  // Dùng mùa của lần trước trong lúc tải để màu không nháy; tải lỗi thì giữ nguyên.
  const season=settings.data?.season??lastSeason();
  useEffect(()=>{
    try{if(settings.data)localStorage.setItem(seasonKey,settings.data.season);}catch{/* Chỉ là bản nhớ tạm. */}
  },[settings.data]);
  const refresh=useCallback(()=>{alerts.retry();unread.retry();settings.retry();},[id]);
  useEffect(()=>{
    if(!id)return;
    const timer=setInterval(refresh,30000);
    return ()=>clearInterval(timer);
  },[id,refresh]);
  return <Account.Provider value={{base:bases[role],notify,compare,compared,savedList,saved,toggle,alerts,unread,settings,season,refresh}}>
    {children}
    {toast&&<div role={toast.error?'alert':'status'} className={'mg-toast'+(toast.error?' failure':'')}>{toast.message}</div>}
  </Account.Provider>;
}

export function Avatar({name='',src,size=''}) {
  const parts=name.replace(/\(.*?\)/g,'').trim().split(/\s+/);
  const initials=parts.length>1?parts[0][0]+parts.at(-1)[0]:name.slice(0,2);
  return src?<img className={'avatar '+size} src={src} alt={name}/>:<span aria-hidden="true" className={'avatar '+size}>{initials.toUpperCase()}</span>;
}
function Menu({label,children,className=''}) {
  const ref=useRef(null);
  const location=useLocation();
  useEffect(()=>{ref.current.open=false;},[location]);
  useEffect(()=>{
    function close(e){if(!ref.current.contains(e.target))ref.current.open=false;}
    document.addEventListener('pointerdown',close);
    return ()=>document.removeEventListener('pointerdown',close);
  },[]);
  return <details className={'account-menu '+className} ref={ref} onKeyDown={e=>{if(e.key==='Escape'){ref.current.open=false;ref.current.querySelector('summary').focus();}}}>
    {label}<div onClick={e=>{if(e.target.closest('a,button[data-close]'))ref.current.open=false;}}>{children}</div>
  </details>;
}
const menuLinks={
  guest:[['','grid','Tổng quan'],['/yeu-cau','document','Yêu cầu đặt chỗ'],['/tin-nhan','chat','Tin nhắn']],
  owner:[['','grid','Tổng quan'],['/yeu-cau','document','Yêu cầu đặt chỗ'],['/lich-phong','calendar','Lịch phòng'],['/homestay','home','Homestay của tôi'],['/tin-nhan','chat','Tin nhắn']],
  admin:[['','grid','Tổng quan'],['/kiem-duyet','shield','Kiểm duyệt homestay'],['/hoa-hong','coins','Hoa hồng'],['/nguoi-dung','users','Người dùng'],['/yeu-cau','document','Yêu cầu đặt chỗ'],['/bao-cao-vi-pham','flag','Báo cáo vi phạm']],
};
export function AccountMenu({dashboard=false}){
  const {user,setUser}=useSession();
  const {base,notify,alerts,unread}=useAccount();
  const navigate=useNavigate();
  async function signOut(){
    try{
      await logout();
      // Cùng transition với navigate, nếu không Protected kịp chuyển sang /dang-nhap.
      startTransition(()=>setUser(null));navigate('/');
    }
    catch(err){if(!isStatic)setUser(null);notify(err.message,true);}
  }
  const counts={'/tin-nhan':unread.data,'/thong-bao':alerts.data?.unread};
  const groups=[
    ['',menuLinks[user.role]],
    ['',[['/yeu-thich','heart','Yêu thích'],['/thong-bao','bell','Thông báo']]],
    ['Cài đặt',[[user.role==='guest'?'/ho-so':'/tai-khoan','user','Hồ sơ cá nhân'],['/bao-mat','lock','Mật khẩu và bảo mật'],
      ...(user.role==='admin'?[['/cai-dat','sliders','Giao diện theo mùa']]:[])]],
  ];
  return <Menu className="user-menu" label={<summary aria-label="Menu tài khoản" className={dashboard?'profile':'top-login'}>
    <Avatar name={user.name} src={user.avatar}/><span>{dashboard&&user.role==='admin'?<b>{roles.admin}</b>:<><b>{user.name}</b>{dashboard&&<small>{roles[user.role]}</small>}</>}</span><Icon name="chevron" size={16}/>
  </summary>}>
    <div className="user-menu-head">
      <Avatar name={user.name} src={user.avatar}/>
      <div><strong>{user.name}</strong><span>{roles[user.role]}</span><small>{user.email}</small></div>
    </div>
    {groups.map(([title,links],i)=><div className="user-menu-group" key={i}>
      {title&&<span className="user-menu-title">{title}</span>}
      {links.map(([path,icon,name])=><Link key={path} to={base+path} aria-label={counts[path]>0?`${name} · ${counts[path]} chưa đọc`:undefined}>
        <Icon name={icon}/>{name}{counts[path]>0&&<span className="user-menu-count">{counts[path]}</span>}
      </Link>)}
    </div>)}
    <div className="user-menu-group">
      {dashboard&&<Link to="/"><Icon name="home"/>Trang chủ</Link>}
      <button className="sign-out" data-close onClick={signOut}><Icon name="logout"/>Đăng xuất</button>
    </div>
  </Menu>;
}
const icons={booking:'document',message:'chat',security:'lock',review:'star',moderation:'shield'};
export function AlertList({compact=false,onlyUnread=false,page=1}) {
  const {alerts,notify,base}=useAccount();
  const navigate=useNavigate();
  async function open(n){
    try{
      if(!n.readAt){await readNotification(n.id);alerts.retry();}
      if(n.link?.startsWith('/')&&!n.link.startsWith('//'))navigate(n.type==='security'&&n.link==='/tai-khoan'?base+'/bao-mat':n.link);
    }catch(err){notify(err.message,true);}
  }
  if(alerts.error)return <p role="alert">{alerts.error.message} <button onClick={alerts.retry}>Thử lại</button></p>;
  if(!alerts.data)return <p className="pad" role="status">Đang tải thông báo…</p>;
  const rows=alerts.data.data.filter(n=>!onlyUnread||!n.readAt).slice((page-1)*10,page*10);
  if(!rows.length)return <p className="pad muted">Không có thông báo{onlyUnread?' chưa đọc':''}.</p>;
  return rows.map(n=>{
    const date=new Date(n.createdAt.includes('T')?n.createdAt:n.createdAt.replace(' ','T')+'Z');
    const minutes=Math.floor((Date.now()-date)/60000);
    return <button key={n.id} data-close className={'notification row '+(!n.readAt?'unread':'')} onClick={()=>open(n)}>
      <span className={'tile '+({message:'iris',review:'gold',security:'blue'}[n.type]||'')}><Icon name={icons[n.type]||'bell'}/></span>
      <span className="grow">{n.title}<small>{minutes<1?'Vừa xong':minutes<60?minutes+' phút trước':displayTime(date)}</small></span>
      {!n.readAt&&<span className="dot" aria-label="Chưa đọc"/>}
    </button>;
  });
}
export function MarkAll({mini}){
  const {alerts,notify}=useAccount();
  async function mark(){
    try{await readAllNotifications();alerts.retry();notify('Đã đánh dấu tất cả đã đọc.');}catch(e){notify(e.message,true);}
  }
  return <button className={'btn mark-all'+(mini?' mini':'')} disabled={!alerts.data?.unread} onClick={mark}>Đánh dấu tất cả đã đọc</button>;
}
export function Bell(){
  const {alerts,base}=useAccount();
  const count=alerts.data?.unread;
  return <Menu className="alert-menu" label={<summary className="bell" aria-label={'Thông báo'+(count?' · '+count+' chưa đọc':'')}><Icon name="bell" size={24}/>{count>0&&<span className="alert-count">{count}</span>}</summary>}>
    <div className="between"><strong>Thông báo</strong><MarkAll mini/></div><AlertList compact/><Link className="link" to={base+'/thong-bao'}>Xem tất cả</Link>
  </Menu>;
}
