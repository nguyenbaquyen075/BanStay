import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { management as api } from '../../lib/store';
import { phoneError } from '../../lib/booking';
import Dialog from '../../components/Dialog';
import { useAccount } from '../../components/AccountState';
import { Action, Badge, Collection, Empty, I, Person, Select, Table, Tabs, normalize, money, Search, Data, Field, Panel, Timeline, Title, byName, findById, homeStates, useWorkspace } from './shared';

// Quản trị viên là người duyệt nên sửa thay chủ nhà thì không phải duyệt lại.
function useReview(){
  const {admin}=useWorkspace();
  return {
    review:admin?'Thay đổi có hiệu lực ngay, không cần duyệt lại. Chủ homestay nhận thông báo nếu nhà đang hiển thị.'
      :'Thay đổi thông tin, ảnh, tiện nghi hoặc loại phòng sẽ đưa homestay về trạng thái chờ duyệt lại và tạm dừng hiển thị trong tìm kiếm.',
    save:admin?'Lưu':'Lưu và gửi duyệt',
    saved:text=>text+(admin?'.':' và gửi duyệt lại.'),
  };
}
const areasOf = homes => Object.fromEntries(homes.map(h => [h.areaId, h.area]));
export function Homes(){
  const {admin,base}=useWorkspace();
  const [params]=useSearchParams();
  const [status,setStatus]=useState(params.get('status')??'');
  const [area,setArea]=useState(''),[q,setQ]=useState(''),[sort,setSort]=useState('');
  const load=useCallback(signal=>api.homes(admin,signal),[admin]);
  const path=base+(admin?'/kiem-duyet/':'/homestay/');
  return <><Title action={<Link className="btn primary" to={path+'tao'}><I name="plus"/>Thêm homestay</Link>}>{admin?'Homestay đối tác':'Homestay của tôi'}</Title>
    <Data load={load}>{(homes,reload)=>{
      const shown=homes.filter(h=>(!status||status===h.status)&&(!area||area===h.areaId)&&normalize([h.name,h.address,h.area,admin?h.ownerName:'']).includes(normalize(q)));
      shown.sort(sort==='rooms'?(a,b)=>b.roomTypes.length-a.roomTypes.length:sort==='desc'?(a,b)=>byName(b,a):byName);
      return <section className="card">
        <Tabs values={{'':'Tất cả',...homeStates}} active={status} onChange={setStatus} counts={Object.fromEntries([...Object.keys(homeStates),''].map(k=>[k,homes.filter(h=>!k||h.status===k).length]))}/>
        <div className="filter"><Search value={q} onChange={setQ} placeholder="Tìm tên, địa chỉ…"/>
          <Select label="Khu vực" choices={areasOf(homes)} value={area} onChange={setArea}/>
          <Select label="Sắp xếp" all={false} choices={{'':'Tên A–Z',desc:'Tên Z–A',rooms:'Nhiều loại phòng'}} value={sort} onChange={setSort}/>
        </div>
        <Table rows={shown} empty={admin?'Chưa có homestay ở trạng thái này.':!homes.length?'Thêm homestay đầu tiên để bắt đầu.':null} columns={[
          ['Homestay',h=><Link to={path+h.id}><Person name={h.name} home src={h.image}/></Link>],
          ...(admin?[['Chủ homestay',h=>h.ownerName]]:[]),
          ['Khu vực',h=>h.area],['Số loại phòng',h=>h.roomTypes.length],
          ['Giá tham khảo từ',h=>money(h.price)],
          ...(!admin?[['Đánh giá',h=>h.rating==null?'—':h.rating+' ('+h.reviewCount+')']]:[]),
          ['Kiểm duyệt',h=><><Badge home status={h.status}/>{h.reason&&<small className="red">{h.reason}</small>}</>],
          ...(!admin?[['Nhận yêu cầu',h=><BookingSwitch home={h} done={reload}/>]]:[]),
          ['Thao tác',h=><div className="row tight">{admin&&<Link className="btn mini" to={path+h.id}>Xem</Link>}<Link className="btn mini" aria-label={'Sửa '+h.name} to={path+h.id+(admin?'/sua':'')}>Sửa</Link></div>]
        ]}/>
      </section>;
    }}</Data></>;
}

// Công tắc và giờ nhận/trả phòng lưu ngay; đổi nội quy, chính sách huỷ thì phải duyệt lại.
function BookingSwitch({ home, done, instant = false }) {
  const { notify } = useAccount();
  const [busy, setBusy] = useState(false);
  const checked = instant ? home.instantBook : !home.paused;
  const label = instant ? 'Xác nhận tức thì' : 'Nhận yêu cầu';
  async function toggle() {
    setBusy(true);
    try {
      const updated = await api.settings(home.id, instant ? { instantBook: !checked } : { paused: checked });
      if (instant) notify(checked ? 'Đã tắt xác nhận tức thì.' : 'Đã bật xác nhận tức thì.');
      else notify(checked ? 'Đã tạm ngừng nhận yêu cầu.' : 'Đã mở lại nhận yêu cầu.');
      done(updated);
    } catch (e) { notify(e.message, true); }
    finally { setBusy(false); }
  }
  return <label className="toggle">
    <input type="checkbox" role="switch" checked={checked} disabled={busy || (!instant && home.status !== 'approved')}
      onChange={toggle} aria-label={label + ' · ' + home.name} />
    <span>{instant ? label : checked ? 'Đang nhận' : 'Tạm ngừng'}</span>
  </label>;
}
function PolicyForm({home,done,onToggle}){
  const {admin}=useWorkspace();
  const {notify}=useAccount();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(e){
    e.preventDefault();
    const v=Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);setError('');
    try{
      const saved=await api.settings(home.id,{checkIn:v.checkIn,checkOut:v.checkOut,cancellation:v.cancellation.trim(),rules:v.rules.trim()});
      notify(home.status==='approved'&&saved.status==='pending'?'Đã lưu và gửi duyệt lại.':'Đã lưu chính sách.');done();
    }
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <Panel title="Chính sách">
    <div className="row wrap">
      <BookingSwitch home={home} done={onToggle} />
      <BookingSwitch home={home} done={onToggle} instant />
    </div>
    <small className="muted">Công tắc lưu ngay. Khi bật xác nhận tức thì, hệ thống tự chấp nhận yêu cầu mới nếu đủ phòng cho cả kỳ.</small>
    <form className="form grid" onSubmit={submit}>
    <Field name="checkIn" type="time" label="Giờ nhận phòng" defaultValue={home.checkIn||'14:00'}/><Field name="checkOut" type="time" label="Giờ trả phòng" defaultValue={home.checkOut||'12:00'}/>
    <Field as="textarea" required={false} name="cancellation" label="Chính sách huỷ" maxLength={2000} defaultValue={home.cancellation||''}/>
    <Field as="textarea" required={false} name="rules" label="Quy định" maxLength={2000} defaultValue={home.rules||''}/>
    {error&&<p role="alert" className="notice err">{error}</p>}
    <div className="row end"><small className="muted">{admin?'Thay đổi có hiệu lực ngay.':'Đổi nội quy hoặc chính sách huỷ sẽ đưa homestay về chờ duyệt lại; giờ nhận/trả phòng lưu ngay.'}</small><button className="btn primary" disabled={busy}>{busy?'Đang lưu…':'Lưu thay đổi'}</button></div>
  </form></Panel>;
}

const contactFields = [
  ['name', 'Tên homestay', 100], ['areaId', 'Khu vực'], ['address', 'Địa chỉ', 300],
  ['description', 'Mô tả', 5000], ['hotline', 'Điện thoại riêng', 25], ['email', 'Email riêng', 254],
];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function homeErrors(values) {
  const errors = {};
  if (values.ownerId === '') errors.ownerId = 'Chọn chủ homestay hoặc thêm đối tác mới.';
  if (values.ownerId === 'new') {
    if (!values.ownerName.trim()) errors.ownerName = 'Vui lòng nhập họ tên đối tác.';
    if (!emailPattern.test(values.ownerEmail.trim())) errors.ownerEmail = 'Nhập địa chỉ email hợp lệ.';
    if (values.ownerPhone.trim() && phoneError(values.ownerPhone)) errors.ownerPhone = phoneError(values.ownerPhone);
  }
  for (const [name, label, max] of contactFields) {
    if (!values[name].trim()) errors[name] = 'Vui lòng nhập ' + label.toLowerCase() + '.';
    else if (values[name].length > max) errors[name] = 'Tối đa ' + max + ' ký tự.';
  }
  if (!/^\+?[0-9][0-9 .()-]{6,23}$/.test(values.hotline.trim()) || values.hotline.replace(/\D/g, '').length < 8)
    errors.hotline = 'Nhập ít nhất 8 chữ số, có thể thêm dấu + ở đầu.';
  if (!emailPattern.test(values.email.trim())) errors.email = 'Nhập địa chỉ email hợp lệ.';
  return errors;
}
// Quản trị viên chọn chủ nhà đã có tài khoản hoặc khai báo đối tác mới.
function OwnerFields({ owners, errors }) {
  const [owner, setOwner] = useState('');
  return <><h3>Chủ homestay</h3><div className="grid">
    <div className="wide"><Field as="select" name="ownerId" label="Đối tác *" value={owner} onChange={e => setOwner(e.target.value)} error={errors.ownerId}>
      <option value="">Chọn đối tác</option><option value="new">+ Đối tác mới, chưa có tài khoản</option>
      {owners.map(o => <option key={o.id} value={o.id}>{o.name} · {o.email}</option>)}
    </Field></div>
    {owner === 'new' && <>
      <Field name="ownerName" label="Họ tên đối tác *" maxLength={100} error={errors.ownerName}/>
      <Field name="ownerEmail" type="email" label="Email đăng nhập *" maxLength={254} error={errors.ownerEmail}/>
      <Field name="ownerPhone" type="tel" label="Số điện thoại" required={false} maxLength={25} error={errors.ownerPhone}/>
      <p className="wide sm muted">Hệ thống tạo tài khoản chủ homestay và cấp đường dẫn để đối tác tự đặt mật khẩu.</p>
    </>}
  </div><hr/><h3>Thông tin homestay</h3></>;
}
function HomeForm({ home, areas, owners, cancel, done }) {
  const { review, saved } = useReview();
  const [errors, setErrors] = useState({});
  const [values, setValues] = useState(null);
  const label = home ? 'Lưu thay đổi' : 'Tạo homestay';
  function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    const problems = homeErrors(fields);
    setErrors(problems);
    if (Object.keys(problems).length) return form.elements.namedItem(Object.keys(problems)[0]).focus();
    setValues(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v.trim()])));
  }
  return <Panel title={home ? 'Chỉnh sửa thông tin' : 'Thông tin cơ sở'}>
    <p>Điền đủ các trường. Khách chỉ xem được liên hệ riêng khi yêu cầu được chấp nhận.</p>
    <form className="form" noValidate onSubmit={submit} onChange={e => setErrors({ ...errors, [e.target.name]: '' })}>
      {owners && <OwnerFields owners={owners} errors={errors}/>}
      <div className="grid">
        {contactFields.map(([name, label, max]) => <div key={name} className={['description', 'address'].includes(name) ? 'wide' : ''}>
          <Field name={name} label={label + ' *'} defaultValue={home?.[name] || ''} error={errors[name]} maxLength={max}
            {...(name === 'description' ? { as: 'textarea', rows: 5 } : name === 'areaId' ? { as: 'select' } :
              { type: name === 'email' ? 'email' : name === 'hotline' ? 'tel' : 'text' })}>
            {name === 'areaId' ? <><option value="">Chọn khu vực</option>
              {areas.map(a => <option value={a.id} key={a.id}>{a.name}</option>)}</> : undefined}
          </Field>
        </div>)}
      </div>
      <div className="row end"><button type={home?'reset':'button'} className="btn" onClick={home?()=>setErrors({}):cancel}>Huỷ</button>
        <button className="btn primary">{label}</button></div>
    </form>
    {values && <Action title={label + '?'} label="Xác nhận" close={() => setValues(null)}
      description={home ? review : owners ? 'Homestay ở trạng thái chờ duyệt. Bổ sung loại phòng, tiện nghi, ảnh rồi bấm Duyệt để hiển thị cho khách.' : 'Sau khi tạo, hãy thêm ảnh, tiện nghi và loại phòng để khách có thể tìm thấy nhà khi được duyệt.'}
      run={() => owners ? api.createPartnerHome(values) : api.saveHome(home?.id, values)} success={home ? saved('Đã lưu') : owners ? 'Đã thêm homestay.' : 'Đã tạo homestay và gửi duyệt.'} done={done} />}
  </Panel>;
}
const editorTabs={info:'Thông tin',amenities:'Tiện nghi',photos:'Ảnh',rooms:'Loại phòng',policy:'Chính sách'};
function Invite({ home, close }) {
  const { notify } = useAccount();
  const link = new URL(home.inviteLink, window.location.origin).href;
  async function copy() {
    try { await navigator.clipboard.writeText(link); notify('Đã sao chép đường dẫn.'); }
    catch { notify('Trình duyệt không cho sao chép. Hãy chọn và sao chép thủ công.', true); }
  }
  return <Dialog className="dash action-dialog" title="Đường dẫn kích hoạt" close={close}><div className="form">
    <p>Gửi đường dẫn này cho {home.ownerName} để đặt mật khẩu và đăng nhập. Dùng được một lần, trong 7 ngày và chỉ hiện lúc này.</p>
    <Field name="link" label="Đường dẫn" readOnly value={link} onFocus={e => e.target.select()}/>
    <div className="row end wrap"><button className="btn" onClick={copy}>Sao chép</button><button className="btn primary" onClick={close}>Tiếp tục thêm phòng</button></div>
  </div></Dialog>;
}
export function NewHome() {
  const navigate = useNavigate();
  const { admin } = useWorkspace();
  const [made, setMade] = useState(null);
  const list = admin ? '/quan-tri/kiem-duyet' : '/quan-ly/homestay';
  const next = h => navigate(list + '/' + h.id + (admin ? '/sua' : '') + '?tab=rooms', { replace: true });
  const load = useCallback(async signal => {
    const [areas, owners] = await Promise.all([api.areas(signal), admin && api.userPage({ role: 'owner', locked: '0', sort: 'name', limit: 200 }, signal)]);
    return { areas, owners: admin ? owners.data : undefined };
  }, [admin]);
  return <><Title back={[list, admin ? 'Homestay đối tác' : 'Homestay của tôi']}>Thêm homestay</Title>
    <section className="card editor"><div className="tabs">{Object.entries(editorTabs).map(([key,name])=><button key={key} disabled={key!=='info'} className={key==='info'?'active':''} title={key==='info'?undefined:'Lưu thông tin homestay trước'}>{name}</button>)}</div>
    <div className="pad"><p className="notice"><I name="info"/>Lưu thông tin cơ sở trước để thêm loại phòng, tiện nghi và ảnh.</p></div>
    <Data load={load}>{data => <HomeForm {...data} cancel={() => navigate(list)} done={h => h.inviteLink ? setMade(h) : next(h)}/>}</Data></section>
    {made && <Invite home={made} close={() => next(made)}/>}</>;
}

function Decision({ home, reload }) {
  const [target, setTarget] = useState('');
  const labels = { approved: home.status === 'hidden' ? 'Hiện lại' : 'Duyệt', rejected: 'Từ chối', hidden: 'Ẩn' };
  const descriptions = { approved: 'Khách sẽ xem được thông tin cơ sở. Tìm kiếm chỉ hiển thị nhà có loại phòng phù hợp.',
    rejected: 'Chủ homestay sẽ thấy lý do để chỉnh sửa và gửi duyệt lại.', hidden: 'Khách sẽ không tìm thấy homestay này cho đến khi được hiện lại.' };
  return <div className="row wrap">
    {home.status !== 'approved' && <button className="btn primary" onClick={() => setTarget('approved')}>{labels.approved}</button>}
    {home.status === 'pending' && <button className="btn danger" onClick={() => setTarget('rejected')}>Từ chối</button>}
    {home.status === 'approved' && <button className="btn" onClick={() => setTarget('hidden')}>Ẩn</button>}
    {target && <Action title={labels[target] + ' homestay?'} description={descriptions[target]} reason={target==='hidden'?'Lý do ẩn *':target==='rejected'}
      label={'Xác nhận ' + labels[target].toLowerCase()} danger={target !== 'approved'} close={() => setTarget('')}
      run={v => api.moderate(home.id, target, v.reason?.trim())} done={reload} success={'Homestay · ' + homeStates[target]} />}
  </div>;
}

function Photos({ home, reload, readOnly }) {
  const { review, saved } = useReview();
  const [photo, setPhoto] = useState(null);
  const [pendingUpload,setPendingUpload]=useState(null);
  const [remove, setRemove] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function upload(event,replace) {
    const file=event.dataTransfer?.files[0] || event.target.files?.[0];
    if(!file||busy)return;
    if(event.target.files)event.target.value='';
    setError('');
    const ext = file.name.split('.').pop().toLowerCase().replace(/^jpg$/, 'jpeg');
    if (!['jpeg', 'png', 'webp'].includes(ext) || file.type !== 'image/' + ext)
      return setError('Hãy chọn ảnh JPG, PNG hoặc WebP đúng định dạng.');
    if (!file.size || file.size > 5 * 1024 * 1024) return setError('Ảnh phải có dữ liệu và không vượt quá 5 MiB.');
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
      const magic = String.fromCharCode(...bytes);
      const valid = { jpeg: magic.startsWith('\xff\xd8\xff'), png: magic.startsWith('\x89PNG\r\n\x1a\n'),
        webp: magic.startsWith('RIFF') && magic.slice(8) === 'WEBP' };
      if (!valid[ext]) throw new Error('Nội dung ảnh không khớp định dạng tệp.');
      setPendingUpload({replace,file});
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <Panel title={'Ảnh homestay (' + home.images.length + ')'}>
    {!readOnly && <label className="mg-field drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e);}}>Kéo thả hoặc thêm ảnh JPG, PNG hoặc WebP · Tối đa 5 MiB
      <input type="file" accept=".jpg,.jpeg,.png,.webp" disabled={busy} onChange={upload} aria-invalid={!!error} />
      {busy && <span role="status">Đang kiểm tra ảnh…</span>}
      {error && <span role="alert" className="red">{error}</span>}
    </label>}
    {!home.images.length && <p>Chưa có ảnh. Ảnh đầu tiên sẽ làm ảnh bìa.</p>}
    <div className="mg-gallery">{home.images.map((img, i) => <div key={img.id}>
      <button onClick={() => setPhoto(img)}><img src={img.path} alt={'Xem ảnh ' + (i + 1)} /></button>
      <div className="between wrap"><small>{i === 0 ? 'Ảnh bìa' : 'Ảnh ' + (i + 1)}</small>
        {!readOnly&&<label className="link">Thay ảnh<input hidden disabled={busy} type="file" accept=".jpg,.jpeg,.png,.webp" onChange={e=>upload(e,img.id)}/></label>}
        {!readOnly && <button disabled={busy} className="btn mini danger" onClick={() => setRemove(img)}>Xoá ảnh</button>}</div>
    </div>)}</div>
    {photo && <Dialog className="mg-view" title={home.name} close={() => setPhoto(null)}><img src={photo.path} alt={home.name} /></Dialog>}
    {pendingUpload && <Action title={pendingUpload.replace?'Thay ảnh?':'Thêm ảnh?'} label="Xác nhận" close={()=>setPendingUpload(null)}
      description={pendingUpload.file.name+' · '+review}
      run={()=>pendingUpload.replace?api.replaceImage(pendingUpload.replace,pendingUpload.file):api.upload(home.id,pendingUpload.file)}
      done={reload} success={saved('Đã tải ảnh')} />}
    {remove && <Action danger title="Xoá ảnh?" label="Xác nhận xoá" close={() => setRemove(null)}
      description={'Ảnh sẽ bị xoá vĩnh viễn. '+review} run={() => api.deleteImage(remove.id)}
      done={reload} success={saved('Đã xoá ảnh')} />}
  </Panel>;
}

const roomFields = [['capacity', 'Sức chứa mỗi phòng', 1, 100], ['price', 'Giá tham khảo mỗi đêm (đồng)', 0, 1e9], ['quantity', 'Số lượng phòng', 1, 1000]];
function Rooms({ home, reload, readOnly }) {
  const { review, save, saved } = useReview();
  const [edit, setEdit] = useState(null);
  const [remove, setRemove] = useState(null);
  const types = home.roomTypes;
  function validate(fields) {
    const errors = {};
    if (!fields.name.trim() || fields.name.length > 100) errors.name = 'Nhập tên loại phòng từ 1 đến 100 ký tự.';
    if (types.some(r => r.id !== edit.id && r.name === fields.name.trim())) errors.name = 'Tên loại phòng đã tồn tại.';
    for (const [name, , min, max] of roomFields) {
      if (!/^\d+$/.test(fields[name]) || +fields[name] < min || +fields[name] > max)
        errors[name] = 'Nhập số nguyên từ ' + min + ' đến ' + max.toLocaleString('vi-VN') + '.';
    }
    return errors;
  }
  return <Panel title="Loại phòng" action={!readOnly && <button className="btn" onClick={() => setEdit({})}>+ Thêm loại phòng</button>}>
    <Collection rows={types} search={r => r.name} placeholder="Tìm loại phòng"
      filters={[[ 'capacity', 'Sức chứa', Object.fromEntries(types.map(r => [r.capacity, r.capacity + ' khách'])) ]]}
      sorts={[[ 'Giá thấp trước', (a, b) => a.price - b.price ], ['Giá cao trước', (a, b) => b.price - a.price], ['Tên A–Z', byName]]}
      empty={readOnly ? 'Chưa có loại phòng để khách tìm kiếm.' : 'Chọn “Thêm loại phòng” để khai báo sức chứa và giá.'}
      columns={[[ 'Tên phòng', r => <strong>{r.name}</strong> ], ['Sức chứa', r => r.capacity + ' khách'],
        ['Tham khảo/đêm', r => money(r.price)], ['Số lượng', r => r.quantity],
        ...(!readOnly ? [['Thao tác', r => <div className="row wrap"><button className="link" onClick={() => setEdit(r)}>Sửa</button>
          <button className="btn mini danger" onClick={() => setRemove(r)}>Xoá</button></div>]] : [])]} />
    {edit && <Action title={edit.id ? 'Sửa loại phòng' : 'Thêm loại phòng'} label={save} close={() => setEdit(null)}
      description={review} validate={validate} done={reload} success={saved('Đã lưu loại phòng')}
      run={v => api.saveRoom(home.id, edit.id, { name: v.name.trim(), price: +v.price, capacity: +v.capacity, quantity: +v.quantity })}>
      {errors => <><Field name="name" label="Tên loại phòng *" defaultValue={edit.name} error={errors.name} maxLength={100} />
        {roomFields.map(([name, label, min, max]) => <Field key={name} name={name} type="number" inputMode="numeric"
          min={min} max={max} label={label + ' *'} defaultValue={edit[name]} error={errors[name]} />)}</>}
    </Action>}
    {remove && <Action danger title="Xoá loại phòng?" label="Xác nhận xoá" close={() => setRemove(null)}
      description={'Xoá vĩnh viễn “' + remove.name + '”. Không thể xoá nếu đã có yêu cầu. ' + review}
      run={() => api.deleteRoom(remove.id)} done={reload} success={saved('Đã xoá loại phòng')} />}
  </Panel>;
}

// editing: quản trị viên dùng chung trình sửa với chủ nhà.
export function HomeDetail({ editing = false }) {
  const { admin, base } = useWorkspace();
  const preview = admin && !editing;
  const { review, save, saved } = useReview();
  const { id } = useParams();
  const [params,setParams]=useSearchParams();
  const tab=Object.hasOwn(editorTabs,params.get('tab'))?params.get('tab'):'info';
  const {changed}=useWorkspace();
  const [amenities, setAmenities] = useState(false);
  const [policy, setPolicy] = useState(null);
  const load = useCallback(async signal => {
    if (!preview) {
      const [h, areas, features] = await Promise.all([api.home(id, signal), api.areas(signal), api.amenities(signal)]);
      return { h, areas, features };
    }
    const h = findById(await api.homes(true, signal), id);
    const log = await api.log(signal, { home: h.id });
    return { h, log: log.reverse(), owner: { id: h.ownerId, name: h.ownerName } };
  }, [preview, id]);
  const back=!admin?[base+'/homestay','Homestay của tôi']:preview?[base+'/kiem-duyet','Homestay đối tác']:[base+'/kiem-duyet/'+id,'Xem và duyệt'];
  return <Data load={load}>{({h,areas,features,log,owner},retry)=>{
    const reload=()=>{changed();retry();};
    return <>
      <Title back={back} action={<><Badge status={h.status} home/>{preview&&<Link className="btn" to={base+'/kiem-duyet/'+h.id+'/sua'}><I name="sliders"/>Chỉnh sửa</Link>}</>}>{preview?h.name:'Sửa · '+h.name}</Title>
      {h.reason&&<p className="notice err">Lý do từ chối · {h.reason}</p>}
      {preview?<div className="grid split start"><div className="stack">
        <Panel title="Xem trước homestay" action={h.status==='approved'&&<Link className="link" to={'/homestays/'+h.slug}>Xem trang công khai →</Link>}>
          <div className="grid previewgrid">{h.image&&<img className="photo" src={h.image} alt=""/>}
            <div className="rail"><h2>{h.name}</h2><span className="muted sm">{h.address} · {h.area}</span><p>{h.description}</p>
              <Link to={base+'/nguoi-dung/'+owner.id}><Person name={owner.name} sub="Chủ homestay"/></Link><small>{h.hotline} · {h.email}</small>
            </div>
          </div><hr/><h3>Tiện nghi</h3><div className="row wrap">{h.amenities.length?h.amenities.map(name=><span className="amenity" key={name}>{name}</span>):'Chưa khai báo tiện nghi.'}</div>
        </Panel><Rooms home={h} readOnly/><Photos home={h} readOnly/>
      </div><Panel title="Thao tác"><Decision home={h} reload={reload}/><hr/><h3>Lịch sử kiểm duyệt</h3>{log.length?<Timeline rows={[...log].reverse()} render={r=>homeStates[r.status]}/>:<Empty>Chưa có thao tác kiểm duyệt.</Empty>}</Panel></div>:
      <section className="card editor">
        <Tabs values={editorTabs} active={tab} onChange={tab=>setParams({tab})}/>
        {tab!=='policy'&&<div className="pad"><p className="notice"><I name="info"/>{review}</p></div>}
        {tab==='info'&&<HomeForm home={h} areas={areas} done={reload}/>}
        {tab==='photos'&&<Photos home={h} reload={reload}/>}
        {tab==='rooms'&&<Rooms home={h} reload={reload}/>}
        {tab==='policy'&&<PolicyForm home={policy?.source === h ? policy.updated : h} done={reload}
          onToggle={updated => setPolicy({ source: h, updated })} />}
        {tab==='amenities'&&<Panel title="Tiện nghi" action={<button className="btn" onClick={()=>setAmenities(true)}>Sửa tiện nghi</button>}>
          <div className="row wrap">{h.amenities.length?h.amenities.map(name=><span className="amenity" key={name}>{name}</span>):'Chưa khai báo tiện nghi.'}</div>
          {amenities&&<Action title="Sửa tiện nghi" label={save} close={()=>setAmenities(false)} description={'Bỏ chọn tất cả để gỡ toàn bộ tiện nghi. '+review}
            run={v=>api.setAmenities(h.id,features.filter(a=>v['amenity-'+a.id]).map(a=>a.id))} done={reload} success={saved('Đã lưu tiện nghi')}>
            {()=>[...new Set(features.map(a=>a.category))].map(group=><div key={group||'all'} className="rail"><b>{group||'Tiện nghi'}</b><div className="grid">{features.filter(a=>a.category===group).map(a=><label className="radio" key={a.id}><input type="checkbox" name={'amenity-'+a.id} defaultChecked={h.amenityIds.includes(a.id)}/>{a.name}</label>)}</div></div>)}
          </Action>}
        </Panel>}
      </section>}
    </>;
  }}</Data>;
}
