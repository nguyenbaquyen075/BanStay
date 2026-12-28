import { useCallback, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { roles } from '../../components/AccountState';
import { management as api } from '../../lib/store';
import { exportCSV } from '../../lib/dashboard';
import { ipName, Action, Badge, Data, Empty, Field, I, Pages, Panel, Person, Search, Select, State, Table, Tabs, Timeline, Title, date, homeStates, normalize, options, time, usePaged, useWorkspace } from './shared';
import { reasons, reportStates, reportTone } from './Account';
import { useAccount } from '../../components/AccountState';

function LockState({account}){
  return <Badge status={account.locked?'rejected':'accepted'}>{account.locked?'Đã khoá':'Hoạt động'}</Badge>;
}
function UserDetail({id,reload:reloadList}){
  const {user}=useWorkspace();
  const [open,setOpen]=useState(false),[dialog,setDialog]=useState(null);
  const load=useCallback(signal=>api.user(id,signal),[id]);
  return <Data load={load}>{(u,again)=>{
    const reload=()=>{again();reloadList();};
    const label=u.locked?'Mở khoá':'Khoá';
    return <section className="card stack side-panel"><div className="between wrap"><h2>Thông tin người dùng</h2><LockState account={u}/></div>
      <Person name={u.name} sub={u.email}/><hr/><div className="kv mg-facts">Vai trò<b>{roles[u.role]}</b>Ngày tạo<b>{date(u.createdAt)}</b>Yêu cầu đặt chỗ<b>{u.requestCount}</b></div>
      {u.role==='owner'&&<><hr/><h3>Homestay sở hữu ({u.homes.length})</h3>{!u.homes.length&&<Empty>Chưa có homestay.</Empty>}{u.homes.map(h=><Link className="between sm" key={h.id} to={'/quan-tri/kiem-duyet/'+h.id}>{h.name}<Badge home status={h.status}/></Link>)}</>}
      <hr/><h3>Lịch sử khoá tài khoản</h3>
      {u.history.length?<Timeline rows={[...u.history].reverse()} render={r=>r.locked?'Khoá tài khoản':'Mở khoá tài khoản'}/>:<p className="muted sm">Chưa ghi nhận lần khoá hoặc mở khoá nào.</p>}
      <hr/><h3>Lịch sử đăng nhập</h3>
      {u.logins?.length?<div className="stack tight">{u.logins.slice(0,5).map(l=><div className="between sm" key={l.id}><span>{time(new Date(l.at).toISOString())} · {ipName(l.ip)}</span><Badge status={l.success?'accepted':'rejected'}>{l.success?'Thành công':'Thất bại'}</Badge></div>)}</div>:<p className="muted sm">Chưa có lần đăng nhập nào.</p>}
      {u.id!==user.id&&<div className="row wrap"><button className={'btn '+(u.locked?'primary':'danger')} onClick={()=>setOpen(true)}>{label}</button>
        <button className="btn" onClick={()=>setDialog('role')}>Đổi vai trò</button>
        <button className="btn" onClick={()=>setDialog('logout')}>Buộc đăng xuất</button></div>}
      {dialog==='role'&&<Action title={'Đổi vai trò của '+u.name} label="Lưu vai trò" close={()=>setDialog(null)} done={reload} success="Đã đổi vai trò. Người dùng cần đăng nhập lại."
        description="Không đổi được vai trò của chủ còn homestay hoặc khách còn yêu cầu, hội thoại. Hệ thống luôn giữ ít nhất một quản trị viên."
        run={v=>api.setRole(u.id,v.role)}>{()=> <label className="mg-field">Vai trò mới<select name="role" defaultValue={u.role}>{Object.entries(roles).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label>}</Action>}
      {dialog==='logout'&&<Action title={'Buộc '+u.name+' đăng xuất?'} label="Đăng xuất mọi thiết bị" danger close={()=>setDialog(null)} done={reload}
        description="Mọi phiên đăng nhập hiện có của người dùng sẽ bị thu hồi. Tài khoản không bị khoá." success="Đã buộc đăng xuất." run={()=>api.forceLogout(u.id)}/>}
      {open&&<Action title={label+' tài khoản '+u.name+'?'} danger={!u.locked}
        description={u.locked?'Người dùng có thể đăng nhập lại bằng mật khẩu hiện tại.':'Mọi phiên đăng nhập của người dùng sẽ bị thu hồi ngay.'}
        close={()=>setOpen(false)} label={'Xác nhận '+label.toLowerCase()} run={()=>api.lock(u.id,!u.locked)}
        done={reload} success={'Đã '+label.toLowerCase()+' tài khoản.'}/>}
    </section>;
  }}</Data>;
}
function useDetailSelection(initialId) {
  const [selected, setSelected] = useState(initialId);
  const panel = useRef(null);
  function choose(row) {
    setSelected(row.id);
    if (window.matchMedia?.('(max-width: 1230px)').matches) {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: 'start' });
    }
  }
  return { selected, setSelected, choose, panel };
}

export function Users(){
  const {user}=useWorkspace();
  const {id}=useParams();
  const {selected,setSelected,choose,panel}=useDetailSelection(id);
  const [page,setPage]=useState(1),[q,setQ]=useState(''),[role,setRole]=useState(''),[state,setState]=useState(''),[sort,setSort]=useState('');
  const update=set=>v=>{set(v);setPage(1);setSelected(null);};
  const users=usePaged(api.userPage,{q,role,locked:state,sort,page,limit:8});
  return <><Title>Người dùng</Title><State resource={users}>{({data:shown,total,counts,page:active},reload)=>{
    // Người dùng mở bằng đường dẫn có thể không nằm trong trang đang xem.
    const chosen=selected??shown[0]?.id;
    return <><section className="card">
      <Tabs values={{'':'Tất cả',...roles}} counts={{'':counts.total,...counts}} active={role} onChange={update(setRole)}/>
      <div className="filter"><Search placeholder="Tìm tên hoặc email" value={q} onChange={update(setQ)}/>
      <Select label="Vai trò" choices={roles} value={role} onChange={update(setRole)}/>
      <Select label="Trạng thái" choices={{0:'Hoạt động',1:'Đã khoá'}} value={state} onChange={update(setState)}/>
      <Select label="Sắp xếp" choices={{'':'Theo mã',name:'Tên A–Z',recent:'Mới nhất'}} all={false} value={sort} onChange={update(setSort)}/></div>
    </section>
    <div className="grid details"><section className="card"><Table rows={shown} selected={shown.find(u=>String(u.id)===String(chosen))?.id} choose={choose} className="users compact"
      columns={[[ 'Tên và email',u=><button className="user-link" onClick={()=>choose(u)}><Person name={u.name} sub={u.email}/>{user.id===u.id&&<small>Tài khoản của bạn</small>}</button>],
        ['Vai trò',u=>roles[u.role]],['Homestay / Yêu cầu',u=>u.role==='owner'?u.homeCount+' homestay':u.role==='guest'?u.requestCount+' yêu cầu':'—'],
        ['Ngày tạo',u=>date(u.createdAt),'num'],['Trạng thái',u=><LockState account={u}/>]]}/>
      <Pages count={total} page={active} setPage={n=>{setPage(n);setSelected(null);}}/></section>
      <div ref={panel} tabIndex={-1} className="detail-target">
        {chosen!=null&&<UserDetail key={chosen} id={chosen} reload={reload}/>}
      </div></div></>;
  }}</State></>;
}
const actions={'settings.update':'Đổi cài đặt hệ thống','announcement.create':'Gửi thông báo hệ thống','auth.login':'Đăng nhập','auth.login_failed':'Đăng nhập thất bại','auth.password':'Đổi mật khẩu','auth.reset':'Đặt lại mật khẩu',
  'user.lock':'Khoá tài khoản','user.unlock':'Mở khoá tài khoản','user.role':'Đổi vai trò','user.logout':'Buộc đăng xuất',
  'commission.rate':'Đổi tỷ lệ hoa hồng','commission.paid':'Đã thu hoa hồng','commission.unpaid':'Bỏ ghi nhận hoa hồng',
  'user.create':'Tạo tài khoản đối tác','home.create':'Thêm homestay','home.update':'Sửa homestay','moderation.approved':'Duyệt homestay','moderation.rejected':'Từ chối homestay','moderation.hidden':'Ẩn homestay',
  'review.hide':'Ẩn đánh giá','review.show':'Hiện đánh giá','report.processing':'Nhận xử lý báo cáo','report.resolved':'Xử lý báo cáo','report.dismissed':'Bác bỏ báo cáo',
  'catalog.create':'Thêm danh mục','catalog.update':'Sửa danh mục','catalog.delete':'Xoá danh mục','backup.create':'Tạo bản sao lưu','backup.download':'Tải bản sao lưu'};
function SystemLog(){
  const {notify}=useAccount();
  const [q,setQ]=useState(''),[action,setAction]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('');
  const [page,setPage]=useState(1);
  const update=set=>v=>{set(v);setPage(1);};
  const query={q,action,from,to};
  const log=usePaged(api.audit,{...query,page,limit:8});
  const columns=[['Thời gian',r=>time(r.createdAt),'num'],['Người thực hiện',r=>r.actorName||'—'],['Hành động',r=>actions[r.action]||r.action],['Đối tượng',r=>r.detail||(r.targetType?r.targetType+' #'+r.targetId:'—')],['IP',r=>ipName(r.ip)]];
  async function download(){
    try{const rows=await api.auditAll(query);exportCSV('nhat-ky-he-thong',[columns.map(c=>c[0]),...rows.map(r=>columns.map(c=>c[1](r)))]);}
    catch(e){notify(e.message,true);}
  }
  return <State resource={log}>{({data:rows,total,page:active})=><>
    <div className="filter"><Search value={q} onChange={update(setQ)} placeholder="Tìm người, đối tượng, IP"/>
      <Select label="Hành động" choices={actions} value={action} onChange={update(setAction)}/>
      <input aria-label="Từ ngày" type="date" value={from} onChange={e=>update(setFrom)(e.target.value)}/><input aria-label="Đến ngày" type="date" min={from} value={to} onChange={e=>update(setTo)(e.target.value)}/>
      <button className="btn" disabled={!total} onClick={download}><I name="download"/>Xuất CSV</button></div>
    <Table rows={rows} empty="Chưa có hoạt động nào." columns={columns}/>
    <Pages count={total} page={active} setPage={setPage}/></>}</State>;
}
export function ModerationLog(){
  const [tab,setTab]=useState('moderation');
  if(tab==='system')return <><Title>Nhật ký</Title><section className="card"><LogTabs tab={tab} setTab={setTab}/><SystemLog/></section></>;
  return <Moderation tabs={<LogTabs tab={tab} setTab={setTab}/>}/>;
}
function LogTabs({tab,setTab}){return <Tabs values={{moderation:'Kiểm duyệt',system:'Hoạt động hệ thống'}} active={tab} onChange={setTab}/>;}
function Moderation({tabs}){
  const {notify}=useAccount();
  const [q,setQ]=useState(''),[status,setStatus]=useState(''),[actor,setActor]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState('');
  const [page,setPage]=useState(1);
  const update=set=>v=>{set(v);setPage(1);};
  const query={q,status,actor,from,to};
  const log=usePaged(api.logPage,{...query,page,limit:8});
  const columns=[['Thời gian',r=>time(r.changedAt),'num'],['Người thực hiện',r=>r.actorName],['Hành động',r=>homeStates[r.status]],['Đối tượng',r=>r.homestayName],['Lý do',r=>r.reason||'—']];
  async function download(){
    try{const rows=await api.log(undefined,query);exportCSV('nhat-ky',[columns.map(c=>c[0]),...rows.map(r=>columns.map(c=>c[1](r)))]);}
    catch(e){notify(e.message,true);}
  }
  return <State resource={log}>{({data:rows,total,actors,page:active})=><>
    <Title action={<button className="btn" disabled={!total} onClick={download}><I name="download"/>Xuất CSV</button>}>Nhật ký</Title>
    <section className="card">{tabs}
      <div className="filter"><Search value={q} onChange={update(setQ)} placeholder="Tìm nhà, người duyệt, lý do"/>
        <Select label="Người dùng" choices={options(actors)} value={actor} onChange={update(setActor)}/>
        <Select label="Hành động" choices={{approved:'Đã duyệt',hidden:'Đã ẩn',rejected:'Bị từ chối'}} value={status} onChange={update(setStatus)}/>
        <input aria-label="Từ ngày" type="date" value={from} onChange={e=>update(setFrom)(e.target.value)}/><input aria-label="Đến ngày" type="date" min={from} value={to} onChange={e=>update(setTo)(e.target.value)}/>
      </div><Table rows={rows} columns={[columns[0],['Người thực hiện',r=><Person name={r.actorName}/>],['Hành động',r=><Badge home status={r.status}/>],['Đối tượng',r=>r.homestayId?<Link className="link" to={'/quan-tri/kiem-duyet/'+r.homestayId}>{r.homestayName}</Link>:r.homestayName],columns[4]]}/>
      <Pages count={total} page={active} setPage={setPage}/>
    </section></>}</State>;
}
const loadCatalog=signal=>Promise.all([api.areas(signal),api.amenities(signal),api.homes(true,signal)]);
const amenityGroups=['Dịch vụ','Sinh hoạt','Ẩm thực'];
function AmenityForm({row,close,done}){
  return <Action title={row?'Sửa tiện nghi':'Thêm tiện nghi'} label={row?'Lưu thay đổi':'Thêm tiện nghi'} close={close} done={done}
    success={row?'Đã cập nhật tiện nghi.':'Đã thêm tiện nghi.'} run={v=>api.saveAmenity(row?.id,{name:v.name.trim(),category:v.category})}
    validate={v=>!v.name.trim()||v.name.length>60?{name:'Nhập tên từ 1 đến 60 ký tự.'}:{}}>
    {errors=><><Field name="name" label="Tên tiện nghi *" defaultValue={row?.name} maxLength={60} error={errors.name}/>
      <label className="mg-field">Nhóm<select name="category" defaultValue={row?.category||amenityGroups[0]}>{amenityGroups.map(g=><option key={g}>{g}</option>)}</select></label></>}
  </Action>;
}
export function Catalog(){
  const [tab,setTab]=useState('amenities'),[q,setQ]=useState(''),[group,setGroup]=useState(''),[edit,setEdit]=useState(null),[remove,setRemove]=useState(null);
  return <Data load={loadCatalog}>{([areas,amenities,homes],reload)=>{
    const isArea=tab==='areas';
    const items=isArea?areas:amenities;
    const used=r=>homes.filter(h=>isArea?h.areaId===r.id:h.amenityIds.includes(r.id)).length;
    const columns=[[ 'Tên',r=><b>{r.name}</b>],['Nhóm',r=>isArea?'Khu vực':r.category||'—'],['Số homestay dùng',used]];
    if(!isArea)columns.push(['Thao tác',r=><div className="row wrap"><button className="btn mini" onClick={()=>setEdit(r)}>Sửa</button><button className="btn mini danger" onClick={()=>setRemove(r)}>Xoá</button></div>]);
    return <><Title action={!isArea&&<button className="btn primary" onClick={()=>setEdit({})}><I name="plus"/>Thêm tiện nghi</button>}>Danh mục</Title>
      <section className="card"><Tabs active={tab} values={{amenities:'Tiện nghi',areas:'Khu vực'}} onChange={v=>{setGroup('');setQ('');setTab(v);}}/>
      {isArea&&<div className="notice wrap"><I name="info"/>Khu vực gắn với dữ liệu điểm đến của hệ thống nên chỉ xem, không sửa tại đây.</div>}
      <div className="filter"><Search value={q} onChange={setQ} placeholder="Tìm danh mục…"/>{!isArea&&<Select label="Nhóm" choices={Object.fromEntries(amenityGroups.map(g=>[g,g]))} value={group} onChange={setGroup}/>}</div>
      <Table rows={items.filter(r=>(!group||r.category===group)&&normalize(r.name).includes(normalize(q)))} columns={columns}/></section>
      {edit&&<AmenityForm row={edit.id?edit:null} close={()=>setEdit(null)} done={reload}/>}
      {remove&&<Action title={'Xoá tiện nghi '+remove.name+'?'} label="Xoá" danger close={()=>setRemove(null)} done={reload} success="Đã xoá tiện nghi."
        description="Chỉ xoá được tiện nghi chưa homestay nào dùng." run={()=>api.deleteAmenity(remove.id)}/>}</>;
  }}</Data>;
}
const targetNames={homestay:'Homestay',review:'Đánh giá',message:'Tin nhắn'};
function Violation({id,reload}){
  const [act,setAct]=useState(null);
  const load=useCallback(signal=>api.violation(id,signal),[id]);
  return <Data load={load}>{(r,again)=>{
    const done=()=>{again();reload();};
    const open=['new','processing'].includes(r.status);
    const acts={processing:['Nhận xử lý','processing','none'],hide:['Ẩn nội dung','resolved','hide'],lock:['Khoá người dùng','resolved','lock'],dismissed:['Bác bỏ','dismissed','none'],resolved:['Đánh dấu đã xử lý','resolved','none']};
    return <section className="card stack side-panel"><div className="between wrap"><h2>Báo cáo #{r.id}</h2><Badge status={reportTone[r.status]}>{reportStates[r.status]}</Badge></div>
      <div className="kv mg-facts">Loại<b>{targetNames[r.targetType]}</b>Lý do<b>{reasons[r.reason]}</b>Người báo cáo<b>{r.reporterName}</b>Ngày gửi<b>{time(r.createdAt)}</b></div>
      {r.description&&<div className="notice wrap">{r.description}</div>}
      <h3>Nội dung bị báo cáo</h3>
      {r.target?<div className="mg-quote"><b>{r.target.title}</b>{r.target.ownerName&&<small>{r.target.ownerName}</small>}<p>{r.target.content}</p>{!!r.target.hidden&&<Badge status="hidden">Đã ẩn</Badge>}</div>:<p className="muted sm">Nội dung không còn tồn tại.</p>}
      {r.related?.length>0&&<><h3>Báo cáo khác cùng nội dung ({r.related.length})</h3>{r.related.map(x=><div className="between sm" key={x.id}><span>#{x.id} · {x.reporterName} · {reasons[x.reason]}</span><Badge status={reportTone[x.status]}>{reportStates[x.status]}</Badge></div>)}</>}
      {r.resolution&&<><h3>Kết quả</h3><p>{r.resolution}</p><small className="muted">{r.handlerName} · {time(r.handledAt)}</small></>}
      {open&&<div className="row wrap panelbtn">{r.status==='new'&&<button className="btn" onClick={()=>setAct('processing')}>Nhận xử lý</button>}
        {r.target&&!r.target.hidden&&<button className="btn danger" onClick={()=>setAct('hide')}>Ẩn nội dung</button>}
        {r.target?.ownerId&&<button className="btn danger" onClick={()=>setAct('lock')}>Khoá người dùng</button>}
        <button className="btn primary" onClick={()=>setAct('resolved')}>Đã xử lý</button>
        <button className="btn" onClick={()=>setAct('dismissed')}>Bác bỏ</button></div>}
      {act&&<Action title={acts[act][0]+' – báo cáo #'+r.id} label={acts[act][0]} danger={['hide','lock'].includes(act)} close={()=>setAct(null)} done={done}
        success="Đã cập nhật báo cáo. Người báo cáo sẽ nhận thông báo." reason={act==='processing'?false:'Kết quả xử lý *'}
        description={act==='lock'?'Tài khoản '+(r.target?.ownerName||'')+' sẽ bị khoá và đăng xuất ngay.':act==='hide'?'Nội dung sẽ bị ẩn khỏi người dùng.':undefined}
        run={v=>api.handleViolation(r.id,{status:acts[act][1],action:acts[act][2],resolution:v.reason?.trim()})}/>}
    </section>;
  }}</Data>;
}
export function Violations(){
  const [tab,setTab]=useState(''),[type,setType]=useState(''),[reason,setReason]=useState(''),[page,setPage]=useState(1);
  const {selected,setSelected,choose,panel}=useDetailSelection(null);
  const update=set=>v=>{set(v);setPage(1);setSelected(null);};
  const reports=usePaged(api.violations,{status:tab,type,reason,page,limit:8});
  return <><Title>Báo cáo vi phạm</Title><State resource={reports}>{({data:shown,total,counts,page:active},reload)=>{
    const chosen=shown.find(r=>r.id===selected)||shown[0];
    return <div className="grid details"><section className="card">
      <Tabs values={{'':'Tất cả',...reportStates}} counts={{'':Object.values(counts).reduce((a,b)=>a+b,0),...counts}} active={tab} onChange={update(setTab)}/>
      <div className="filter"><Select label="Loại" choices={targetNames} value={type} onChange={update(setType)}/><Select label="Lý do" choices={reasons} value={reason} onChange={update(setReason)}/></div>
      <Table rows={shown} selected={chosen?.id} choose={choose} empty="Không có báo cáo nào." columns={[[ 'Loại',r=>targetNames[r.targetType],'num'],
        ['Nội dung',r=><button type="button" className="user-link" onClick={()=>choose(r)} aria-label={'Xem báo cáo #'+r.id}><strong>{r.target?.title||'#'+r.targetId}</strong><small className="clamp">{r.target?.content?.slice(0,60)}</small></button>],['Người báo cáo',r=>r.reporterName],
        ['Lý do',r=>reasons[r.reason]],['Ngày',r=>date(r.createdAt),'num'],['Trạng thái',r=><Badge status={reportTone[r.status]}>{reportStates[r.status]}</Badge>]]}/>
      <Pages count={total} page={active} setPage={n=>{setPage(n);setSelected(null);}}/></section>
      <div ref={panel} tabIndex={-1} className="detail-target">{chosen?<Violation key={chosen.id} id={chosen.id} reload={reload}/>:<Panel title="Chi tiết báo cáo"><Empty>Chọn một báo cáo để xem.</Empty></Panel>}</div></div>;
  }}</State></>;
}
const size=n=>n<1024*1024?(n/1024).toLocaleString('vi-VN',{maximumFractionDigits:1})+' KB':(n/1048576).toLocaleString('vi-VN',{maximumFractionDigits:1})+' MB';
export function Backup(){
  const {notify}=useAccount();
  const [busy,setBusy]=useState(false);
  return <Data load={api.backups}>{(rows,reload)=>{
    async function create(){setBusy(true);try{await api.createBackup();notify('Đã tạo bản sao lưu.');reload();}catch(e){notify(e.message,true);}finally{setBusy(false);}}
    async function download(name){try{const blob=await api.downloadBackup(name);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}catch(e){notify(e.message,true);}}
    return <><Title action={<button className="btn primary" disabled={busy} onClick={create}><I name="plus"/>{busy?'Đang sao lưu…':'Tạo bản sao lưu'}</button>}>Sao lưu</Title>
      <div className="notice wrap"><I name="info"/>Khôi phục bằng lệnh <code>npm run db:restore</code> trên máy chủ</div>
      <section className="card"><div className="cardhead"><h2>Các bản sao lưu ({rows.length})</h2></div>
        <Table rows={rows.map(r=>({...r,id:r.name}))} empty="Chưa có bản sao lưu nào." columns={[[ 'Tên tệp',r=><code>{r.name}</code>],['Thời gian',r=>time(r.createdAt),'num'],['Dung lượng',r=>size(r.size)],
          ['Thao tác',r=><button className="btn mini" onClick={()=>download(r.name)}><I name="download"/>Tải về</button>]]}/></section></>;
  }}</Data>;
}
