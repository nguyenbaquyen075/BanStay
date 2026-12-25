import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useResource from '../api/useResource';
import { Avatar } from '../components/AccountState';
import { listConversations, management as api, markRead, openConversation, sendMessage } from '../lib/store';
import { Badge, Empty, I, Search, Select, Title, dates, normalize, useWorkspace } from './management/shared';
import Dialog from '../components/Dialog';
import { ReportButton } from './management/Account';
import { Inventory } from './management/Bookings';

const messageTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const clockTime = new Intl.DateTimeFormat('vi-VN', {timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit'});

// Mẫu trả lời nhanh của chủ homestay: bấm để chèn vào ô soạn tin.
function QuickReplies({onPick}){
  const {data,error,retry}=useResource(api.quickReplies);
  const [manage,setManage]=useState(false);
  return <div className="wide quick-replies row wrap">
    <small className="muted">Mẫu trả lời nhanh:</small>
    {error&&<small className="red">{error.message}</small>}
    {data?.map(r=><button type="button" key={r.id} className="btn mini" title={r.body} onClick={()=>onPick(r.body)}>{r.title}</button>)}
    <button type="button" className="btn mini" onClick={()=>setManage(true)}>Quản lý mẫu</button>
    {manage&&<ManageReplies rows={data||[]} close={()=>setManage(false)} done={retry}/>}
  </div>;
}
function ManageReplies({rows,close,done}){
  const [edit,setEdit]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function run(work){setBusy(true);setError('');try{await work();done();setEdit(null);}catch(e){setError(e.message);}finally{setBusy(false);}}
  function submit(e){
    e.preventDefault();
    const v=Object.fromEntries(new FormData(e.currentTarget));
    if(!v.title.trim()||!v.body.trim())return setError('Cần nhập tiêu đề và nội dung.');
    run(()=>api.saveQuickReply(edit?.id,{title:v.title.trim(),body:v.body.trim()}));
  }
  return <Dialog className="dash action-dialog" title="Mẫu trả lời nhanh" close={close}>
    <div className="stack">{!rows.length&&<Empty>Chưa có mẫu nào.</Empty>}
      {rows.map(r=><div key={r.id} className="between sm"><span><b>{r.title}</b><br/><small className="muted">{r.body}</small></span>
        <span className="row tight"><button type="button" className="btn mini" onClick={()=>setEdit(r)}>Sửa</button><button type="button" className="btn mini danger" disabled={busy} onClick={()=>run(()=>api.deleteQuickReply(r.id))}>Xoá</button></span></div>)}
      <hr/><form key={edit?.id||'new'} className="form" onSubmit={submit}><h3>{edit?'Sửa mẫu':'Thêm mẫu mới'}</h3>
        <label className="mg-field">Tiêu đề<input name="title" maxLength={100} defaultValue={edit?.title}/></label>
        <label className="mg-field">Nội dung<textarea name="body" rows={3} maxLength={1000} defaultValue={edit?.body}/></label>
        {error&&<p role="alert" className="notice err">{error}</p>}
        <div className="row end">{edit&&<button type="button" className="btn danger" onClick={()=>setEdit(null)}>Huỷ sửa</button>}<button className="btn primary" disabled={busy}>{edit?'Lưu mẫu':'Thêm mẫu'}</button></div>
      </form></div>
  </Dialog>;
}
function Chat({thread,refresh,onRead}){
  const {user,base,owner}=useWorkspace();
  const [text,setText]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const log=useRef(null);
  useEffect(()=>{log.current.scrollTop=log.current.scrollHeight;},[thread.messages.length]);
  useEffect(()=>{
    if(thread.unread&&thread.messages.length){
      markRead(thread.id,thread.messages.at(-1).id).then(()=>onRead(thread.id,thread.messages.length),err=>setError(err.message));
    }
  },[thread,onRead]);
  async function send(e){
    e.preventDefault();if(busy||!text.trim())return;
    setBusy(true);
    try{await sendMessage(thread.id,text);setText('');refresh();}
    catch(err){setError(err.message);}finally{setBusy(false);}
  }
  return <section className="chat-pane conversation" aria-label="Hội thoại">
    <header className="chathead row wrap"><Link className="chat-back" to={base+'/tin-nhan'}>← Danh sách</Link>
      <Avatar name={thread.other}/><div><h3>{thread.other}</h3><small>{thread.name}</small></div></header>
    <div className="messages" role="log" ref={log}>
      {!thread.messages.length&&<Empty>Chưa có tin nhắn. Hãy gửi lời chào.</Empty>}
      {thread.messages.map(m=>{
        const mine=m.senderId===user.id;
        return <div key={m.id} className={'message '+(mine?'mine':'')}>{!mine&&<Avatar name={thread.other}/>}
          <div className="msgbody"><p className={'bubble'+(m.hidden?' muted':'')}>{m.text}</p><div className="bubbletime wrap"><time dateTime={m.at}>{messageTime.format(new Date(m.at))}</time>{!mine&&!m.hidden&&<ReportButton type="message" id={m.reportId??m.id}/>}</div></div>
        </div>;
      })}
    </div>
    <form className="composer" onSubmit={send}>
      {error&&<p role="alert" className="red">{error}</p>}
      {owner&&<QuickReplies onPick={body=>{setText(old=>old?old+'\n'+body:body);setError('');}}/>}
      <textarea rows={2} value={text} maxLength={2000} aria-label="Nội dung tin nhắn" placeholder="Viết tin nhắn…" onChange={e=>{setText(e.target.value);setError('');}}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form.requestSubmit();}}}/>
      <button className="btn primary" disabled={busy||!text.trim()}>Gửi <I name="send"/></button>
    </form>
  </section>;
}
export default function Messages(){
  const {user,base,owner,changed}=useWorkspace();
  const [params]=useSearchParams();
  const [q,setQ]=useState(''),[home,setHome]=useState('');
  const [narrow,setNarrow]=useState(()=>!!window.matchMedia?.('(max-width: 700px)').matches);
  const [read,setRead]=useState({});
  const onRead=useCallback((key,length)=>{setRead(old=>({...old,[key]:length}));changed();},[]);
  useEffect(()=>{
    const media=window.matchMedia?.('(max-width: 700px)');if(!media)return;
    const sync=()=>setNarrow(media.matches);
    media.addEventListener('change',sync);
    return ()=>media.removeEventListener('change',sync);
  },[]);
  const slug=params.get('homestay');
  const load=useCallback(async signal=>{
    const opened=slug&&!owner?await openConversation(slug,signal):null;
    const [threads,rows]=await Promise.all([listConversations(signal,user),api.bookings(false,signal)]);
    return {threads,rows,opened:opened?.id,slug};
  },[slug,user,owner]);
  const {data,previousData,loading,error,retry}=useResource(load);
  const current=data||(loading&&previousData?.slug===slug?previousData:null);
  const threads=current?.threads||[];
  const selected=current?.opened||params.get('c')||params.get('id');
  const thread=selected?threads.find(t=>String(t.id)===String(selected)):threads[0];
  const showChat=thread&&(!narrow||selected);
  const related=thread&&current.rows.find(r=>r.homestayId===thread.homestayId&&r.guestId===thread.guestId);
  const filtered=threads.filter(t=>(!home||String(t.homestayId)===home)&&normalize([t.other,t.name]).includes(normalize(q)));
  return <><Title>Tin nhắn</Title>
    {loading&&!current&&<p role="status">Đang tải hội thoại…</p>}
    {error&&<p className="notice err" role="alert">{error.message} <button onClick={retry}>Thử lại</button> <Link to={base+'/tin-nhan'}>Về danh sách</Link></p>}
    {current&&selected&&!thread&&<p className="notice err" role="alert">Không tìm thấy hội thoại. <Link to={base+'/tin-nhan'}>Về danh sách</Link></p>}
    {current&&!threads.length&&<Empty>Chưa có hội thoại nào. <Link className="link" to="/homestay">Xem homestay</Link></Empty>}
    {thread&&<div className="card messenger">
      {(!narrow||!selected)&&<section className="inbox"><div className="rail"><Search value={q} onChange={setQ} placeholder="Tìm hội thoại…"/>
        {owner&&<Select label="Homestay" value={home} onChange={setHome} choices={Object.fromEntries(threads.map(t=>[t.homestayId,t.name]))}/>}</div>
        <nav aria-label="Danh sách hội thoại">{!filtered.length&&<Empty/>}{filtered.map(t=><Link key={t.id} className={'convo '+(thread.id===t.id?'active':'')} to={base+'/tin-nhan?c='+t.id}>
          <Avatar name={t.other}/><div className="grow"><div className="between"><b>{t.other}</b>{t.messages.length>0&&<small>{clockTime.format(new Date(t.messages.at(-1).at))}</small>}</div>
          <small>{t.name}</small><div className="between"><span className="preview">{t.messages.at(-1)?.text||'Chưa có tin nhắn'}</span>
            {t.unread>0&&read[t.id]!==t.messages.length&&<span className="counter">{t.unread}</span>}</div></div></Link>)}</nav>
      </section>}
      {showChat&&<><Chat key={thread.id} thread={thread} refresh={retry} onRead={onRead}/>
        <section className="chatinfo stack">{thread.image&&<img src={thread.image} className="photo" alt=""/>}
          <h2>{thread.slug?<Link to={'/homestays/'+thread.slug}>{thread.name}</Link>:thread.name}</h2><hr/>
          <h3>Yêu cầu liên quan</h3>{related?<><div className="between"><Link className="link" to={base+'/yeu-cau/'+related.id}>#{related.id}</Link><Badge status={related.status}/></div>
            <div className="kv">Lưu trú<b>{dates(related)}</b>Loại phòng<b>{related.roomName}</b>Số phòng<b>{related.rooms}</b>Số khách<b>{related.guests}</b></div>
            {owner&&related.status==='pending'&&<Inventory item={related} rows={current.rows} done={()=>{changed();retry();}}/>}</>:<Empty>Chưa có yêu cầu.</Empty>}
        </section></>}
    </div>}
  </>;
}
