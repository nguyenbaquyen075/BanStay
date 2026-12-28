import { useState } from 'react';
import { useAccount } from '../../components/AccountState';
import { management as api } from '../../lib/store';
import { seasons, seasonOf } from '../../lib/season';
import { I, Panel, State, Title, useWorkspace } from './shared';

const months={xuan:'Tháng 1 đến 3',ha:'Tháng 4 đến 8',thu:'Tháng 9 đến 10',dong:'Tháng 11 đến 12'};
export default function Settings(){
  const {settings}=useAccount();
  const {notify,changed}=useWorkspace();
  const [picked,setPicked]=useState(null),[busy,setBusy]=useState(false);
  const month=new Date().getMonth()+1,now=seasonOf(month);
  const options=[['auto','Tự động theo tháng',`Tháng ${month} đang là ${seasons[now].toLowerCase()}`,now],
    ...Object.entries(seasons).map(([key,name])=>[key,name,months[key],key])];
  return <><Title>Cài đặt</Title>
    <State resource={settings}>{({season})=>{
      const value=picked??season;
      async function save(e){
        e.preventDefault();
        if(busy||value===season)return;
        setBusy(true);
        try{
          await api.saveSiteSettings({season:value});
          changed();
          notify(value==='auto'?'Giao diện sẽ tự đổi theo tháng.':`Đã áp dụng giao diện ${seasons[value].toLowerCase()} cho trang chủ và mọi tài khoản.`);
        }catch(err){notify(err.message,true);}
        finally{setBusy(false);}
      }
      return <Panel title="Giao diện theo mùa">
        <form className="stack" onSubmit={save}>
          <p className="muted" id="season-help">Dùng chung cho trang chủ, các trang công khai, trang đăng nhập và mọi tài khoản. Chọn một mùa thì giữ mùa đó đến khi đổi lại.</p>
          <div className="season-picks" role="radiogroup" aria-label="Giao diện theo mùa" aria-describedby="season-help">
            {options.map(([key,name,note,look])=><label key={key} className="season-pick" data-season={look}>
              <input type="radio" name="season" value={key} checked={value===key} disabled={busy} onChange={()=>setPicked(key)}/>
              <span className="season-minis" aria-hidden="true"><span className="season-mini is-home"/><span className="season-mini"/></span>
              <span className="season-pick-text"><b>{name}</b><small>{note}</small></span>
              {season===key&&<span className="season-using">Đang dùng</span>}
            </label>)}
          </div>
          <div className="row"><button className="btn primary" disabled={busy||value===season}><I name="check"/>{busy?'Đang áp dụng…':'Áp dụng'}</button></div>
        </form>
      </Panel>;
    }}</State>
  </>;
}
