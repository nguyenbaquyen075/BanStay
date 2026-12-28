import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useSession } from '../../components/Session';
import { AccountMenu, Bell, useAccount, useSeason } from '../../components/AccountState';
import useResource from '../../api/useResource';
import { management as api } from '../../lib/store';
import { Workspace,I,Panel,useWorkspace } from './shared';
import { Homes, HomeDetail, NewHome } from './Homes';
import { Bookings } from './Bookings';
import { Calendar, Activity, Overview } from './Overview';
import { Users, ModerationLog, Catalog, Violations, Backup } from './Admin';
import { Profile, Security, Alerts, Favorites, Reports } from './Account';
import Reviews from './Reviews';
import Messages from '../Messages';
import QuickSearch from './QuickSearch';
import Customers from './Customers';
import Announcements from './Announcements';
import Settings from './Settings';
import Commissions from './Commissions';
import SeasonFoot from './SeasonFoot';
import { RecentlyViewed } from '../StayLists';

const overview=['tong-quan','grid','Tổng quan'],requests=['yeu-cau','document','Yêu cầu đặt chỗ'],messages=['tin-nhan','chat','Tin nhắn'],account=['tai-khoan','user','Hồ sơ'],reviews=['danh-gia','star','Đánh giá'];
const navigation={
  owner:[
    ['Vận hành',overview,requests,['lich-phong','calendar','Lịch phòng'],['homestay','home','Homestay của tôi']],
    ['Khách hàng',['khach-hang','users','Khách hàng'],messages,reviews],
    ['Báo cáo',['bao-cao','graph','Báo cáo hoạt động']],
    ['Tài khoản',account],
  ],
  admin:[
    ['Quản lý',overview,['kiem-duyet','home','Homestay đối tác'],['nguoi-dung','users','Người dùng'],requests,['hoa-hong','coins','Hoa hồng']],
    ['Nội dung',reviews,['bao-cao-vi-pham','flag','Báo cáo vi phạm'],['danh-muc','grid','Danh mục']],
    ['Hệ thống',['thong-bao-he-thong','bell','Thông báo hệ thống'],['nhat-ky','clock','Nhật ký'],['sao-luu','database','Sao lưu'],['cai-dat','sliders','Cài đặt'],account],
  ],
  guest:[
    ['Chuyến đi',overview,requests,messages,['danh-gia','star','Đánh giá của tôi']],
    ['Khám phá',['yeu-thich','heart','Yêu thích'],['da-xem','clock','Đã xem gần đây']],
    ['Tài khoản',['thong-bao','bell','Thông báo'],['bao-cao','flag','Báo cáo đã gửi'],['ho-so','user','Hồ sơ'],['bao-mat','lock','Bảo mật']],
  ],
};
const collapseKey='banstay.sidebar.collapsed';
function Sidebar({badges,collapsed,toggle,season}){
  const {user,base}=useWorkspace();
  const label=collapsed?'Mở rộng thanh menu':'Thu gọn thanh menu';
  return <aside><div className="side">
    <button type="button" className="side-toggle row" aria-label={label} title={label} aria-expanded={!collapsed} onClick={toggle}>
      <I name={collapsed?'right':'left'}/><span className="side-text">Thu gọn</span>
    </button>
    <nav aria-label="Khu tài khoản">
      {navigation[user.role].map(([group,...links])=><Fragment key={group}>
        <span className="side-group">{group}</span>
        {links.map(([path,icon,name])=><NavLink key={path} end={path==='tong-quan'} to={path==='tong-quan'?base:base+'/'+path} title={name}
          aria-label={name+(badges[path]>0?' · '+badges[path]:'')} className={({isActive})=>'navlink'+(isActive?' current':'')}>
          <I name={icon}/><span className="side-text">{name}</span>{badges[path]>0&&<span className="counter">{badges[path]}</span>}
        </NavLink>)}
      </Fragment>)}
    </nav>
    <SeasonFoot season={season}/>
  </div></aside>;
}
function Header(){
  const {user}=useSession();
  return <header className="dash-top">
    <Link className="dash-brand" to="/">
      <svg viewBox="0 0 48 42" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"><circle cx="35" cy="9" r="5" fill="#f7c444" stroke="none"/><path d="M2 30 18 7l10 14 4-5 14 16M12 30l6-9 4 6M18 7l2 10 4-1M4 34q14-9 34 2m-29 2q10-6 19 1M24 28q8-4 15-1" strokeWidth="2.4"/></svg>HaGiang Stay
    </Link>
    <QuickSearch/>
    <div className="grow"/><Bell/><AccountMenu dashboard/>
  </header>;
}
export default function Management(){
  const {user}=useSession();
  const {base,notify,alerts,unread,refresh}=useAccount();
  const {pathname,search,hash}=useLocation();
  const admin=user.role==='admin',guest=user.role==='guest',owner=user.role==='owner';
  const season=useSeason();
  const [revision,revise]=useState(0);
  const pending=useResource(useCallback(async signal=>{
    // Chủ nhà lấy tổng từ máy chủ; danh sách của khách không phân trang.
    if(!admin&&!guest)return (await api.bookingPage(false,{status:'pending',limit:1},signal)).total;
    const rows=admin?await api.homes(true,signal):await api.bookings(false,signal);
    return rows.filter(r=>r.status==='pending').length;
  },[admin,pathname,revision]));
  const badges={[admin?'kiem-duyet':'yeu-cau']:pending.data,'tin-nhan':unread.data,'thong-bao':alerts.data?.unread};
  const [collapsed,setCollapsed]=useState(()=>{
    try{return localStorage.getItem(collapseKey)==='1';}catch{return false;}
  });
  function toggle(){
    setCollapsed(!collapsed);
    try{localStorage.setItem(collapseKey,collapsed?'0':'1');}
    catch{notify('Không lưu được thiết lập menu trên trình duyệt.',true);}
  }
  useEffect(()=>{document.querySelector('.side [aria-current=page]')?.scrollIntoView?.({block:'nearest',inline:'center'});},[pathname]);
  return <Workspace.Provider value={{admin,guest,owner,base,user,notify,changed:()=>{revise(n=>n+1);refresh();}}}>
    <div className="dash dashboard" data-season={season}><Header/>
      <div className={'shell'+(collapsed?' collapsed':'')}><Sidebar {...{badges,collapsed,toggle,season}}/>
      <main key={pathname}>
        <Routes>
          <Route index element={<Overview/>}/>
          <Route path="tong-quan" element={<Navigate replace to={base+search+hash}/>}/>
          <Route path="yeu-cau/:id?" element={<Bookings/>}/>
          <Route path="danh-gia" element={<Reviews/>}/>
          <Route path="tin-nhan" element={admin?<Panel title="Tin nhắn">Chỉ khách và chủ homestay tham gia hội thoại mới có quyền xem tin nhắn.</Panel>:<Messages/>}/>
          <Route path="thong-bao" element={<Alerts/>}/>
          <Route path="yeu-thich" element={<Favorites/>}/>
          <Route path={guest?'ho-so':'tai-khoan'} element={<Profile/>}/>
          <Route path="bao-mat" element={<Security/>}/>
          {guest&&<Route path="da-xem" element={<RecentlyViewed/>}/>}
          {guest&&<Route path="bao-cao" element={<Reports/>}/>}
          {owner&&<>
            <Route path="khach-hang" element={<Customers/>}/>
            <Route path="homestay" element={<Homes/>}/>
            <Route path="homestay/tao" element={<NewHome/>}/>
            <Route path="homestay/:id" element={<HomeDetail/>}/>
            <Route path="lich" element={<Navigate replace to="/quan-ly/lich-phong"/>}/>
            <Route path="lich-phong" element={<Calendar/>}/>
            <Route path="bao-cao" element={<Activity/>}/>
          </>}
          {admin&&<>
            <Route path="thong-bao-he-thong" element={<Announcements/>}/>
            <Route path="homestay" element={<Navigate replace to="/quan-tri/kiem-duyet"/>}/>
            <Route path="homestay/:id" element={<HomeDetail/>}/>
            <Route path="kiem-duyet" element={<Homes/>}/>
            <Route path="kiem-duyet/tao" element={<NewHome/>}/>
            <Route path="kiem-duyet/:id" element={<HomeDetail/>}/>
            <Route path="kiem-duyet/:id/sua" element={<HomeDetail editing/>}/>
            <Route path="nguoi-dung/:id?" element={<Users/>}/>
            <Route path="nhat-ky" element={<ModerationLog/>}/>
            <Route path="bao-cao-vi-pham" element={<Violations/>}/>
            <Route path="danh-muc" element={<Catalog/>}/>
            <Route path="sao-luu" element={<Backup/>}/>
            <Route path="cai-dat" element={<Settings/>}/>
            <Route path="hoa-hong" element={<Commissions/>}/>
          </>}
          <Route path="*" element={<Panel title="Không tìm thấy trang"><Link to={base}>Về tổng quan</Link></Panel>}/>
        </Routes>
      </main></div>
    </div>
  </Workspace.Provider>;
}
