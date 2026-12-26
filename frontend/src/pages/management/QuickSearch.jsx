import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import useResource from '../../api/useResource';
import { management as api } from '../../lib/store';
import { I, normalize, useWorkspace } from './shared';

async function results(query, {admin,guest,base}, signal){
  // Chủ nhà và quản trị tìm ở máy chủ; khách lọc trên yêu cầu của chính mình.
  const top={q:query,limit:5};
  const [requests,homes,users,chats]=await Promise.all([
    guest?api.bookings(false,signal):api.bookingPage(admin,top,signal).then(r=>r.data),guest?[]:api.homes(admin,signal),
    admin?api.userPage(top,signal).then(r=>r.data):[],admin?[]:api.conversations(signal),
  ]);
  const rows=[];
  function add(group,icon,items,label,path,filtered){
    const matches=items.map(item=>({group,icon,label:label(item),to:base+path(item)}))
      .filter(row=>filtered||normalize(row.label).includes(query));
    rows.push(...matches.slice(0,5));
  }
  add('Yêu cầu','document',requests,r=>'#'+r.id+' · '+r.guestName+' · '+r.homestayName,r=>'/yeu-cau/'+r.id,!guest);
  add('Homestay','home',homes,h=>h.name,h=>(admin?'/kiem-duyet/':'/homestay/')+h.id);
  add('Người dùng','user',users,u=>u.name+' · '+u.email,u=>'/nguoi-dung/'+u.id,true);
  add('Hội thoại','chat',chats,t=>(guest?t.ownerName:t.guestName)+' · '+t.homestayName,t=>'/tin-nhan?c='+t.id);
  return rows;
}

export default function QuickSearch(){
  const {admin,guest,base}=useWorkspace();
  const navigate=useNavigate(), location=useLocation();
  const [value,setValue]=useState(''),[open,setOpen]=useState(false),[index,setIndex]=useState(-1);
  const query=normalize(value.trim());
  const expanded=open&&query.length>=2;
  const [term,setTerm]=useState('');
  useEffect(()=>{
    setTerm('');
    if(!expanded)return;
    const timer=setTimeout(()=>setTerm(query),250);
    return ()=>clearTimeout(timer);
  },[query,expanded]);
  useEffect(()=>{setOpen(false);setValue('');setIndex(-1);},[location]);
  const resource=useResource(useCallback(signal=>term?results(term,{base,admin,guest},signal):Promise.resolve([]),[term,base,admin,guest]));
  const waiting=term!==query||resource.loading;
  const rows=waiting?[]:resource.data||[];
  useEffect(()=>{
    if(expanded&&index>=0)document.getElementById('quick-'+index)?.scrollIntoView?.({block:'nearest'});
  },[expanded,index]);
  function pick(row){
    if(row){setOpen(false);navigate(row.to);}
  }
  function keyDown(e){
    if(e.nativeEvent.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();setOpen(false);setIndex(-1);return;}
    if(e.key==='Enter'&&expanded){e.preventDefault();pick(rows[Math.max(0,index)]);return;}
    if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
    e.preventDefault();setOpen(true);
    if(rows.length)setIndex(e.key==='ArrowDown'?(index+1)%rows.length:index<=0?rows.length-1:index-1);
  }
  return <div className="find" role="search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false);}}>
    <I name="search"/><input type="search" role="combobox" aria-label="Tìm kiếm nhanh" aria-autocomplete="list"
      aria-expanded={expanded} aria-controls={expanded?'quick-results':undefined}
      aria-activedescendant={expanded&&rows[index]?'quick-'+index:undefined}
      placeholder={guest?'Tìm yêu cầu, hội thoại…':admin?'Tìm người dùng, homestay, yêu cầu…':'Tìm khách, homestay, yêu cầu…'}
      value={value} onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onKeyDown={keyDown}
      onChange={e=>{setValue(e.target.value);setOpen(true);setIndex(-1);}}/>
    {expanded&&<div className="quick-popup" onMouseDown={e=>e.preventDefault()}>
      {waiting?<p role="status">Đang tìm kiếm…</p>:resource.error?<p role="alert">{resource.error.message} <button className="link" onClick={resource.retry}>Thử lại</button></p>
        :!rows.length&&<p role="status">Không tìm thấy kết quả phù hợp.</p>}
      <div role="listbox" aria-label="Kết quả nhanh" id="quick-results" aria-busy={waiting}>
        {rows.map((r,i)=><div role="option" id={'quick-'+i} key={r.to} aria-selected={index===i}
          className="row" onMouseMove={()=>setIndex(i)} onClick={()=>pick(r)}>
          <I name={r.icon}/><span><small>{r.group}</small>{r.label}</span>
        </div>)}
      </div>
    </div>}
  </div>;
}
