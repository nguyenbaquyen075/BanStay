import { useState } from 'react';
import useResource from '../../api/useResource';
import { management as api } from '../../lib/store';
import { Field, I, Panel, State, Table, Title, time, useWorkspace } from './shared';

const audiences={all:'Tất cả',guest:'Khách',owner:'Chủ homestay'};
export default function Announcements(){
  const {notify,changed}=useWorkspace();
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const history=useResource(api.announcements);
  async function send(e){
    e.preventDefault();
    if(busy)return;
    const form=e.currentTarget;
    const {title,audience,link}=Object.fromEntries(new FormData(form));
    if(!title.trim())return setError('Vui lòng nhập tiêu đề thông báo.');
    setBusy(true);setError('');
    try{
      const result=await api.createAnnouncement({title:title.trim(),audience,link:link.trim()||null});
      form.reset();history.retry();changed();
      notify('Đã gửi thông báo tới '+result.recipientCount+' người.');
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }
  return <><Title>Thông báo hệ thống</Title>
    <Panel title="Gửi thông báo">
      <form className="form" onSubmit={send} onChange={()=>setError('')}>
        <Field name="title" label="Tiêu đề *" maxLength={200} placeholder="Nhập tối đa 200 ký tự" disabled={busy}/>
        <div className="grid">
          <Field as="select" label="Đối tượng nhận *" name="audience" disabled={busy}>
            {Object.entries(audiences).map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </Field>
          <Field name="link" label="Liên kết nội bộ (tuỳ chọn)" placeholder="/homestay" required={false} disabled={busy}/>
        </div>
        {error&&<p role="alert" className="notice err">{error}</p>}
        <div className="between wrap"><small className="muted">Chỉ gửi tới tài khoản chưa bị khoá. Tất cả bao gồm cả quản trị viên.</small>
          <button className="btn primary" disabled={busy}><I name="send"/>{busy?'Đang gửi…':'Gửi thông báo'}</button>
        </div>
      </form>
    </Panel>
    <section className="card"><h2 className="cardhead">Lịch sử đã gửi</h2>
      <State resource={history}>{rows=><Table rows={rows} empty="Chưa gửi thông báo hệ thống nào." columns={[
        ['Tiêu đề',r=><><b>{r.title}</b>{r.link&&<small>{r.link}</small>}</>],
        ['Người gửi',r=>r.senderName],['Đối tượng',r=>audiences[r.audience]],
        ['Số người nhận',r=>r.recipientCount],['Thời gian',r=>time(r.createdAt),'num'],
      ]}/>}</State>
    </section>
  </>;
}
