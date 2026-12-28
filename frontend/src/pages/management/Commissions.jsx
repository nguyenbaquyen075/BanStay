import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { management as api } from '../../lib/store';
import { exportCSV } from '../../lib/dashboard';
import { todayVN } from '../../lib/booking';
import { Action, Badge, Empty, Field, I, Metrics, Pages, Panel, Person, Select, State, Table, Title, date, dates, money, nights, usePaged } from './shared';

const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
const label=month=>month.split('-').reverse().join('/');
const shift=(month,n)=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5)-1+n,1)).toISOString().slice(0,7);
const short=n=>n>=1e6?(n/1e6).toLocaleString('vi-VN',{maximumFractionDigits:1})+' tr':n?Math.round(n/1000)+' k':'0';
const size=8;

function Chart({months,month,pick}){
  const end=todayVN().slice(0,7);
  const rows=Array.from({length:6},(_,i)=>shift(end,i-5)).map(m=>months.find(r=>r.month===m)||{month:m,amount:0,paid:0});
  const max=Math.max(1,...rows.map(r=>r.amount));
  return <Panel title="Hoa hồng 6 tháng gần đây" action={<div className="row wrap xs"><span className="row tight"><i className="swatch paid"/>Đã thu</span><span className="row tight"><i className="swatch due"/>Chưa thu</span></div>}>
    <div className="bar-chart">{rows.map(r=><button type="button" key={r.month} className="bar-column" aria-pressed={r.month===month} onClick={()=>pick(r.month)}
      aria-label={`Tháng ${label(r.month)}: hoa hồng ${money(r.amount)}, đã thu ${money(r.paid)}`}>
      <b>{short(r.amount)}</b>
      <span className="due" style={{height:(r.amount-r.paid)*80/max+'%'}}/><span className="paid" style={{height:r.paid*80/max+'%'}}/>
      <small>{label(r.month)}</small></button>)}</div>
  </Panel>;
}
export default function Commissions(){
  const [month,setMonth]=useState(todayVN().slice(0,7)),[home,setHome]=useState(''),[page,setPage]=useState(1),[homePage,setHomePage]=useState(1),[dialog,setDialog]=useState(null);
  const resource=usePaged(useCallback(({month},signal)=>api.commissions(month,signal),[]),{month});
  const open=month>=todayVN().slice(0,7);
  const pick=m=>{setMonth(m);setHome('');setPage(1);setHomePage(1);};
  const pickHome=id=>{setHome(String(id));setPage(1);};
  return <State resource={resource}>{data=>{
    const {rate,stays,payments,months}=data;
    // Khách ở xong mới tính hoa hồng, chưa trả phòng thì là dự kiến.
    const done=stays.filter(s=>s.checkOut<=todayVN()),coming=stays.filter(s=>s.checkOut>todayVN());
    const homes=[...Map.groupBy(stays,s=>s.homestayId)].map(([id,rows])=>{
      const finished=rows.filter(s=>s.checkOut<=todayVN());
      return {id,name:rows[0].homestayName,ownerName:rows[0].ownerName,count:finished.length,coming:rows.length-finished.length,
        total:sum(finished,'total'),commission:sum(finished,'commission'),payment:payments.find(p=>p.homestayId===id)};
    }).sort((a,b)=>b.commission-a.commission||a.name.localeCompare(b.name,'vi'));
    const paid=homes.filter(h=>h.payment),debts=months.filter(m=>m.month<todayVN().slice(0,7)&&m.amount>m.paid);
    const shown=home?stays.filter(s=>String(s.homestayId)===home):stays;
    const csv=()=>exportCSV('hoa-hong-'+data.month,[['Mã yêu cầu','Homestay','Chủ homestay','Khách','Loại phòng','Số phòng','Nhận phòng','Trả phòng','Giá trị phòng','Tỷ lệ (%)','Hoa hồng','Trạng thái'],
      ...stays.map(s=>[s.id,s.homestayName,s.ownerName,s.guestName,s.roomName,s.rooms,s.checkIn,s.checkOut,s.total,s.rate,s.commission,
        s.checkOut>todayVN()?'Dự kiến':payments.some(p=>p.homestayId===s.homestayId)?'Đã thu':'Chưa thu'])]);
    return <><Title action={<><input className="choice" type="month" aria-label="Chọn tháng" value={month} onChange={e=>{if(e.target.value)pick(e.target.value);}}/>
      <button className="btn" disabled={!stays.length} onClick={csv}><I name="download"/>Xuất CSV</button>
      <button className="btn primary" onClick={()=>setDialog({type:'rate'})}><I name="sliders"/>Tỷ lệ {rate}%</button></>}>Hoa hồng</Title>
      <Metrics items={[
        ['coins','Hoa hồng tháng '+label(data.month),money(sum(done,'commission')),,done.length+' lượt khách đã trả phòng'],
        ['calendar','Dự kiến thêm',money(sum(coming,'commission')),,coming.length+' lượt khách chưa trả phòng'],
        ['check','Đã thu tháng '+label(data.month),money(sum(paid,'commission')),,paid.length+' homestay đã trả'],
        ['clock','Còn phải thu',money(sum(debts,'amount')-sum(debts,'paid')),,debts.length?'Của '+debts.length+' tháng đã kết thúc':'Không còn khoản nào'],
      ]}/>
      <Chart months={months} month={month} pick={pick}/>
      <section className="card"><div className="cardhead"><h2>Theo homestay</h2></div>
        <Table rows={homes.slice((homePage-1)*size,homePage*size)} empty="Không có khách trả phòng trong tháng này." columns={[
          ['Homestay',h=><><b>{h.name}</b><small>{h.ownerName}</small></>],
          ['Lượt khách',h=><button type="button" className="link" aria-label={'Xem khách đặt tại '+h.name} onClick={()=>{pickHome(h.id);document.getElementById('khach-dat')?.scrollIntoView?.({behavior:'smooth'});}}>{h.count} lượt{h.coming>0&&<small>+{h.coming} sắp tới</small>}</button>],
          ['Giá trị phòng',h=>money(h.total),'num'],['Hoa hồng',h=><b>{money(h.commission)}</b>,'num'],
          ['Trạng thái',h=>h.payment?<><Badge status="accepted">Đã thu</Badge><small>{date(h.payment.paidAt)}</small></>:<Badge status={open?'info':'pending'}>{open?'Đang tính':'Chưa thu'}</Badge>],
          ['',h=>!open&&h.commission>0&&<button className="btn mini" aria-label={(h.payment?'Bỏ ghi nhận: ':'Ghi nhận đã thu: ')+h.name} onClick={()=>setDialog({type:'pay',home:h})}>{h.payment?'Bỏ ghi nhận':'Ghi nhận thu'}</button>],
        ]}/><Pages page={homePage} setPage={setHomePage} count={homes.length} size={size}/>
      </section>
      <section className="card" id="khach-dat"><div className="cardhead between wrap"><h2>Theo phòng khách đặt</h2>
        {homes.length>0&&<Select label="Homestay" value={home} choices={Object.fromEntries(homes.map(h=>[h.id,h.name]))} onChange={pickHome}/>}</div>
        {!shown.length?<Empty>Chưa có phòng nào được đặt trong tháng này.</Empty>:<><Table rows={shown.slice((page-1)*size,page*size)} columns={[
          ['Mã',s=><Link className="code" to={'/quan-tri/yeu-cau/'+s.id}>#{s.id}</Link>],
          ['Khách',s=><Person name={s.guestName}/>],
          ['Homestay / loại phòng',s=><><b>{s.homestayName}</b><small>{s.roomName}</small></>],
          ['Ngày lưu trú',s=><>{dates(s)}<small>{nights(s)} đêm · {s.rooms} phòng</small></>,'num'],
          ['Giá trị phòng',s=>money(s.total),'num'],
          ['Hoa hồng',s=><><b>{money(s.commission)}</b><small>{s.rate}%{s.checkOut>todayVN()?' · dự kiến':''}</small></>,'num'],
        ]}/><Pages page={page} setPage={setPage} count={shown.length} size={size}/></>}
      </section>
      <p className="sm muted">Hoa hồng tính trên giá phòng của yêu cầu đã chấp nhận, vào tháng khách trả phòng, theo tỷ lệ tại lúc khách đặt. Hệ thống không thu tiền trực tuyến: chủ homestay chuyển ngoài hệ thống, quản trị viên ghi nhận sau khi tháng kết thúc.</p>
      {dialog?.type==='rate'&&<Action title="Tỷ lệ hoa hồng" label="Lưu tỷ lệ" success="Đã lưu tỷ lệ hoa hồng." close={()=>setDialog(null)} done={resource.retry}
        description="Áp dụng cho mọi homestay, với yêu cầu gửi từ lúc lưu. Yêu cầu đã gửi giữ tỷ lệ cũ."
        validate={v=>/^\d+$/.test(v.rate)&&+v.rate<=50?{}:{rate:'Nhập số nguyên từ 0 đến 50.'}} run={v=>api.setCommissionRate(Number(v.rate))}>
        {errors=><Field type="number" inputMode="numeric" min="0" max="50" step="1" name="rate" label="Phần trăm trên giá phòng *" defaultValue={rate} error={errors.rate}/>}</Action>}
      {dialog?.type==='pay'&&<Action title={dialog.home.payment?'Bỏ ghi nhận đã thu?':'Ghi nhận đã thu?'} label={dialog.home.payment?'Bỏ ghi nhận':'Đã thu'} close={()=>setDialog(null)} done={resource.retry}
        success={dialog.home.payment?'Đã bỏ ghi nhận.':'Đã ghi nhận hoa hồng.'}
        description={`${dialog.home.name} · tháng ${label(data.month)} · ${money(dialog.home.commission)}`} run={()=>api.markCommission(dialog.home.id,data.month,!dialog.home.payment)}/>}
    </>;
  }}</State>;
}
