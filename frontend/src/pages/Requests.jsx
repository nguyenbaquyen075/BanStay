import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { canCancel, cancelRequest, editRequest, getHomestay } from '../lib/store';
import { MAX_ADVANCE_DAYS, dateError, phoneError, shiftDate, stayLimitError, todayVN } from '../lib/booking';
import { Action, Data, Field, I, dates, options } from './management/shared';
import { ReviewButton } from './management/Reviews';

function Edit({item,close,done}){
  const load=useCallback(signal=>getHomestay(item.slug,signal),[item.slug]);
  function validate(v){
    const errors={};
    const invalidDates = (v.checkIn!==item.checkIn || v.checkOut!==item.checkOut) && (dateError(v) || stayLimitError(v.checkIn, v.checkOut));
    if(invalidDates)errors.checkIn=invalidDates;
    const error = phoneError(v.phone);
    if(error)errors.phone=error;
    for(const key of ['guests','rooms'])if(!Number.isInteger(+v[key])||+v[key]<1)errors[key]='Nhập số nguyên dương.';
    return errors;
  }
  return <Data load={load}>{home=><Action title={'Sửa yêu cầu #'+item.id} description={item.homestayName} label="Lưu thay đổi" close={close} done={done} success="Đã cập nhật yêu cầu." validate={validate}
    run={v=>editRequest(item.id,{...v,guests:+v.guests,rooms:+v.rooms,note:v.note.trim()})}>
    {errors=><><Field label="Loại phòng" name="roomTypeId" as="select" defaultValue={item.roomTypeId}>{Object.entries(options(home.rooms)).map(([id,name])=><option key={id} value={id}>{name}</option>)}</Field>
    <div className="grid">{[['checkIn','Ngày nhận'],['checkOut','Ngày trả'],['guests','Số khách'],['rooms','Số phòng']].map(([key,label],i)=><Field key={key} name={key} label={label} type={i<2?'date':'number'} min={i<2?todayVN():1} max={key==='checkIn'?shiftDate(todayVN(),MAX_ADVANCE_DAYS):undefined} defaultValue={item[key]} error={errors[key]}/>)}</div>
    <Field name="phone" type="tel" label="Số điện thoại *" error={errors.phone} defaultValue={item.guestPhone||''}/>
    <Field name="note" as="textarea" rows={3} label="Ghi chú" maxLength={1000} required={false} error={errors.note} defaultValue={item.note||''}/></>}
  </Action>}</Data>;
}
export default function RequestActions({item,done}){
  const [mode,setMode]=useState('');
  const close=()=>setMode('');
  return <div className="rail">
    {item.status==='pending'&&<div className="notice"><I name="info"/>Đang chờ chủ homestay xác nhận. Chỗ ở chưa được xác nhận.</div>}
    {item.status==='accepted'&&<div className="soft">Liên hệ chủ nhà<p>{[item.hotline,item.ownerEmail].filter(Boolean).join(' · ')||'Chưa có thông tin liên hệ.'}</p></div>}
    <div className="row wrap panelbtn">{item.status==='pending'&&<button className="btn primary" onClick={()=>setMode('edit')}>Sửa yêu cầu</button>}
      {canCancel(item.status,item.checkIn)&&<button className="btn danger" onClick={()=>setMode('cancel')}>Huỷ yêu cầu</button>}
      {item.canReview&&<ReviewButton item={item} done={done}/>}
    </div>
    <Link className="btn" to={'/tai-khoan/tin-nhan?homestay='+encodeURIComponent(item.slug)}>Nhắn tin với chủ nhà</Link>
    {mode==='edit'&&<Edit item={item} close={close} done={done}/>}
    {mode==='cancel'&&<Action title={'Huỷ yêu cầu #'+item.id+'?'} description={item.homestayName+' · '+dates(item)} label="Xác nhận huỷ" close={close} danger done={done} success="Đã huỷ yêu cầu."
      run={v=>cancelRequest(item.id,[v.reason,v.note.trim()].filter(Boolean).join(' · '))}
      validate={v=>v.reason==='Khác'&&!v.note.trim()?{note:'Vui lòng nhập lý do huỷ.'}:{}}>
      {errors=><><Field as="select" name="reason" label="Lý do huỷ">{['Đổi lịch trình','Tìm được chỗ khác','Lý do cá nhân','Khác'].map(v=><option key={v}>{v}</option>)}</Field><Field as="textarea" name="note" required={false} label="Ghi chú" rows={3} maxLength={460} error={errors.note}/></>}
    </Action>}
  </div>;
}
