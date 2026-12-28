import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Dialog from '../../components/Dialog';
import Icon from '../../components/Icon';
import { Avatar, useAccount, useSeason } from '../../components/AccountState';
import useResource from '../../api/useResource';
import { displayDate, displayTime, statuses } from '../../lib/booking';

export const Workspace = createContext(null);
export const useWorkspace = () => useContext(Workspace);
export const homeStates = { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Bị từ chối', hidden: 'Đã ẩn' };
export const utc = value => value.includes('T') ? value : value.replace(' ', 'T') + 'Z';
export const time = value => value ? displayTime(utc(value)) : 'Chưa ghi nhận';
export const date = v => v ? new Date(utc(v)).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'}) : '—';
export const ipName = ip => !ip ? '—' : ip === '0:0:0:0::/64' || ip === '127.0.0.1' ? 'Máy này' : ip.endsWith('::/64') ? 'Mạng IPv6 ' + ip.replace('::/64','') : ip;
export const today = () => new Date().toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'full'});
export const dates = r => displayDate(r.checkIn).slice(0,r.checkIn.slice(0,7)===r.checkOut.slice(0,7)?2:10)+'–'+displayDate(r.checkOut);
export const nights = r => (Date.parse(r.checkOut)-Date.parse(r.checkIn))/86400000;
export const money = n => n==null?'—':n.toLocaleString('vi-VN')+' ₫';
export const byName = (a,b)=>a.name.localeCompare(b.name,'vi');
export const options = rows => Object.fromEntries(rows.map(r => [r.id, r.name]));
export const findById = (rows, id) => {
  const row = rows.find(r => String(r.id) === String(id));
  if (!row) throw new Error('Không tìm thấy dữ liệu. Vui lòng kiểm tra lại đường dẫn.');
  return row;
};
export const normalize = value => String(value).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
export function I({name}){return <Icon name={name} className="ico"/>;}
export function Badge({ status, home, children }) {
  const cls={pending:'wait',approved:'yes',accepted:'yes',rejected:'no',hidden:'off',cancelled:'off'};
  return <span className={'tag '+(cls[status]||'info')}>{children || (home ? homeStates : statuses)[status]}</span>;
}
export function Title({ children, action, back }) {
  return <div className="head wrap"><div>
    {back && <Link className="link" to={back[0]}>← {back[1]}</Link>}
    <h1>{children}</h1>
    {!back&&<p>{today()}</p>}
  </div><div className="row wrap">{action}</div></div>;
}
export function Panel({ title, action, children, className = '' }) {
  return <section className={'card pad stack mg-panel '+className}>
    {title && <div className="between wrap"><h2>{title}</h2>{action}</div>}{children}
  </section>;
}
export function State({resource,children}){
  if(resource.loading)return <div className="loading card pad" role="status">Đang tải dữ liệu…</div>;
  if(resource.error)return <div className="notice err" role="alert">{resource.error.message} <button className="btn mini" onClick={resource.retry}>Thử lại</button></div>;
  return children(resource.data,resource.retry);
}
export function Data({load,children}){return <State resource={useResource(load)}>{children}</State>;}
export function Empty({children,icon}){
  if(!icon)return <div className="mg-empty">{children||'Không có kết quả phù hợp.'}</div>;
  return <div className="mg-empty rail">
    <span className="tile"><I name={icon}/></span><p>{children}</p>
    <Link className="btn" to="/homestay">Tìm homestay</Link>
  </div>;
}
// home: nhà chưa có ảnh riêng thì hiện ô biểu tượng, để chủ nhà và quản trị thấy là còn thiếu ảnh.
export function Person({name,sub,src,home}){return <div className="person">{src?<img className="thumb" src={src} alt=""/>:home?<span className="thumb no-photo" title="Chưa có ảnh"><I name="home"/></span>:<Avatar name={name} size={['','blue','iris','gold'][name.length%4]}/>}<div><b>{name}</b>{sub&&<small>{sub}</small>}</div></div>;}
// Có tranh thì mỗi số liệu là một thẻ riêng, tranh lấy theo mùa đang dùng.
export function Metrics({items}){
  const season=useSeason();
  return <div className={(items[0][5]?'arts':'card')+' metrics m'+items.length}>{items.map(([icon,label,value,to,sub,art])=>{
    const Tag=to?Link:'section';
    return <Tag key={label} className={'metric'+(art?' card':'')} to={to}>{art&&<img src={'/images/account/'+season+'/'+art+'.webp'} alt=""/>}<p><I name={icon}/>{label}</p><div className="value">{value}</div>{sub&&<small>{sub}</small>}</Tag>;
  })}</div>;
}
export function Tabs({values,active,onChange,counts}){
  return <div className="tabs">{Object.entries(values).map(([key,label])=><button type="button" key={key} className={key===active?'active':''} aria-pressed={key===active} onClick={()=>onChange(key)}>{label}{counts&&<span>{counts[key]||0}</span>}</button>)}</div>;
}
export function Search({value,onChange,placeholder='Tìm kiếm'}){
  return <label className="fieldbox"><I name="search"/><input type="search" value={value} aria-label={placeholder} placeholder={placeholder} onChange={e=>onChange(e.target.value)}/></label>;
}
export function Select({label,value,choices,onChange,all=true}){
  return <select className="choice" aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
    {all&&<option value="">Tất cả {label.toLowerCase()}</option>}{Object.entries(choices).map(([key,name])=><option key={key} value={key}>{name}</option>)}
  </select>;
}
export function Table({rows,columns,selected,choose,empty,emptyIcon,className=''}) {
  if(!rows.length)return <Empty icon={emptyIcon}>{empty}</Empty>;
  return <div className="table-wrap"><table className={className}><thead><tr>{columns.map(([name,,cellClass],i)=><th key={i} className={cellClass} scope="col">{name}</th>)}</tr></thead>
    <tbody>{rows.map(row=><tr key={row.id} className={row.id===selected?'selected':''} onClick={choose?e=>{if(!e.target.closest('button,input,a,label'))choose(row);}:undefined}>
      {columns.map(([name,render,cellClass],i)=><td key={i} className={cellClass} data-label={typeof name==='string'?name:''}>{render(row)}</td>)}
    </tr>)}</tbody></table></div>;
}
export function Pages({page,setPage,count,size=8}){
  const pages=Math.ceil(count/size);
  // Lọc hoặc xử lý xong làm trang hiện tại không còn dòng nào thì lùi về trang cuối.
  useEffect(()=>{if(count&&page>pages)setPage(pages);},[count,page,pages]);
  if(!count)return null;
  return <div className="pagination wrap"><span>Hiển thị {(page-1)*size+1}–{Math.min(page*size,count)} trong {count} kết quả</span><div className="row tight">
    <button className="btn square" aria-label="Trang trước" disabled={page<=1} onClick={()=>setPage(page-1)}><I name="left"/></button>
    {Array.from({length:pages},(_,i)=>i+1).filter(n=>Math.abs(n-page)<=2).map(n=><button key={n} className={'btn square '+(page===n?'active':'')} onClick={()=>setPage(n)}>{n}</button>)}
    <button className="btn square" aria-label="Trang sau" disabled={page>=pages} onClick={()=>setPage(page+1)}><I name="right"/></button>
  </div></div>;
}
export function Collection({rows,search,placeholder,filters=[],sorts,columns,empty}) {
  const [q,setQ]=useState(''),[sort,setSort]=useState('0'),[filter,setFilter]=useState({});
  const matched=rows.filter(r=>normalize(search(r)).includes(normalize(q))&&filters.every(([k])=>!filter[k]||String(r[k])===filter[k])).sort(sorts[sort][1]);
  return <div>{rows.length>5&&<div className="filter"><Search value={q} onChange={setQ} placeholder={placeholder}/>
    {filters.map(([key,label,choices])=><Select key={key} label={label} value={filter[key]||''} choices={choices} onChange={v=>setFilter({...filter,[key]:v})}/>)}
    <Select label="Sắp xếp" all={false} value={sort} choices={sorts.map(s=>s[0])} onChange={setSort}/></div>}
    <Table rows={matched} columns={columns} empty={!rows.length?empty:null}/></div>;
}
// Danh sách phân trang từ máy chủ: đổi bộ lọc vẫn giữ trang cũ cho tới khi có dữ liệu mới, ô tìm kiếm không mất focus.
export function usePaged(fetch, params) {
  const key = JSON.stringify(params);
  const resource = useResource(useCallback(signal => fetch(JSON.parse(key), signal), [fetch, key]));
  const data = resource.data ?? resource.previousData;
  return { ...resource, data, loading: !data && resource.loading };
}
export function Field({ label, name, error, as: Control = 'input', ...props }) {
  return <label className="mg-field">{label}
    <Control name={name} required {...props} aria-invalid={!!error} aria-describedby={error ? 'err-' + name : undefined} />
    {error && <span className="red" id={'err-' + name}>{error}</span>}
  </label>;
}
export function Action({title,label,description,reason,run,success,close,done,validate,children,danger}){
  const {notify}=useAccount();
  const [errors,setErrors]=useState({}),[busy,setBusy]=useState(false);
  async function submit(event){
    event.preventDefault();
    if(busy)return;
    const form=event.currentTarget,fields=Object.fromEntries(new FormData(form));
    const problems=validate?.(fields)||{};
    if(reason&&!fields.reason.trim())problems.reason='Nhập lý do từ 1 đến 500 ký tự.';
    setErrors(problems);
    if(Object.keys(problems).length)return form.elements.namedItem(Object.keys(problems)[0])?.focus?.();
    setBusy(true);
    try{const result=await run(fields);notify(success);close();done?.(result);}
    catch(error){setErrors({form:error.message});setBusy(false);}
  }
  return <Dialog className="dash action-dialog" title={title} close={()=>{if(!busy)close();}} onKeyDown={e=>{if(busy&&e.key==='Escape')e.preventDefault();}}>
    <form noValidate className="form" onSubmit={submit} onChange={e=>{const name=e.target.name;setErrors(old=>({...old,[name]:'',form:''}));}}>
      {description&&<p>{description}</p>}{children?.(errors)}
      {reason&&<Field as="textarea" label={typeof reason==='string'?reason:'Lý do từ chối *'} rows={4} name="reason" maxLength={500} error={errors.reason}/>}
      {errors.form&&<p role="alert" className="notice err">{errors.form}</p>}
      <div className="row end wrap"><button className="btn" type="button" disabled={busy} onClick={close}>Quay lại</button>
        <button className={'btn '+(danger?'solid':'primary')} disabled={busy}>{busy?'Đang xử lý…':label}</button></div>
    </form>
  </Dialog>;
}
export function Timeline({rows,render}){
  return <div className="history mg-timeline">{rows.map((row,i)=><div className="event" key={row.id??i}>
    <strong>{render(row)}</strong><small>{row.actorName&&row.actorName+' · '}{time(row.changedAt||row.at)}</small>{row.reason&&<p>{row.reason}</p>}
  </div>)}</div>;
}
