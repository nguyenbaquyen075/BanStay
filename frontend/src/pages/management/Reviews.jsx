import { useCallback, useState } from 'react';
import { listMyRequests, createReview, editReview, replyReview, moderateReview, homeReviews, ownerReviews, adminReviews } from '../../lib/store';
import { Action, Badge, Data, Empty, Field, I, Metrics, Pages, Panel, Person, Search, Select, State, Table, Tabs, Title, date, dates, normalize, options, usePaged, utc, useWorkspace } from './shared';
import { ReportButton } from './Account';

function Stars({rating}){
  return <span className="stars" aria-label={rating+' trên 5 sao'}>{[1,2,3,4,5].map(n=><span className={n>rating?'faded':''} key={n}><I name="star"/></span>)}</span>;
}
export function PublicReviews({home}){
  const load=useCallback(signal=>homeReviews(home.id,signal),[home.id]);
  return <section className="bk-card bk-stack"><h2>Đánh giá</h2>
    <Data load={load}>{({data,summary})=>data.length?<><b>{summary.average}/5 · {summary.count} đánh giá</b>
      {data.some(r=>r.isDemo)&&<small className="muted">Đánh giá giả lập để chạy thử, không phải ý kiến của khách thật về cơ sở này.</small>}
      {data.map(r=><article className="bk-stack public-review" key={r.id}>
        <div className="bk-row"><b>{r.guestName} · {date(r.createdAt)}</b><Stars rating={r.rating}/></div>
        <p>{r.comment}</p>{r.reply&&<blockquote><b>Chủ nhà phản hồi</b><p>{r.reply}</p></blockquote>}
        <ReportButton type="review" id={r.id}/>
      </article>)}</>:<p>Chưa có đánh giá cho homestay này.</p>}</Data>
  </section>;
}
export function ReviewButton({item,done}){
  const review=item.review;
  const [rating,setRating]=useState(review?.rating||0),[open,setOpen]=useState(false),[length,setLength]=useState(review?.comment.length||0);
  if(review&&Date.now()-Date.parse(utc(review.createdAt))>7*86400000)return <small>Chỉ sửa được đánh giá trong 7 ngày.</small>;
  const label=review?'Sửa đánh giá':'Viết đánh giá';
  return <><button className={'btn '+(review?'mini':'primary')} onClick={()=>setOpen(true)}>{label}</button>
    {open&&<Action title={label} description={item.homestayName+' · '+dates(item)+' · '+item.roomName} close={()=>setOpen(false)}
      label={review?'Lưu thay đổi':'Gửi đánh giá'} done={done} success="Đã lưu đánh giá."
      validate={v=>!rating?{rating:'Vui lòng chọn số sao.'}:!v.comment.trim()?{comment:'Vui lòng nhập nhận xét.'}:{}}
      run={v=>(review?editReview:createReview)(review?.id||item.id,{rating,comment:v.comment.trim()})}>
      {errors=><><b>Trải nghiệm của bạn thế nào?</b><div className="grid scores">{['Rất tệ','Tệ','Tạm ổn','Tốt','Tuyệt vời'].map((s,i)=><button key={s} type="button" className={'score '+(rating===i+1?'sel':'')} aria-pressed={rating===i+1} onClick={()=>setRating(i+1)}><I name="star"/>{i+1} · {s}</button>)}</div>
        {!rating&&errors.rating&&<span className="red">{errors.rating}</span>}<Field name="comment" label={'Nhận xét * · '+length+'/2000'} as="textarea" rows={5} defaultValue={review?.comment} maxLength={2000} error={errors.comment} onChange={e=>setLength(e.target.value.length)}/></>}
    </Action>}</>;
}
function GuestReviews(){
  return <Data load={listMyRequests}>{(rows,retry)=>{
    const waiting=rows.filter(r=>r.canReview),written=rows.filter(r=>r.review);
    return <><section className="card"><div className="cardhead row"><h2>Chờ đánh giá</h2><span className="counter">{waiting.length}</span></div>
      {waiting.length?waiting.map(r=><div className="between waiting wrap" key={r.id}><Person name={r.homestayName} src={r.image} sub={dates(r)+' · '+r.roomName+' · '+r.nights+' đêm'}/><ReviewButton item={r} done={retry}/></div>):<Empty icon="star">Chưa có chuyến đi nào chờ đánh giá.</Empty>}</section>
      <section className="card"><div className="cardhead between wrap"><h2>Đánh giá đã viết</h2><small>Bạn có thể sửa trong 7 ngày sau khi đăng.</small></div>
        <Table rows={written} emptyIcon="star" empty="Bạn chưa viết đánh giá nào." columns={[[ 'Homestay',r=><Person name={r.homestayName} sub={r.area} src={r.image}/>],['Sao',r=><Stars rating={r.review.rating}/>],['Nhận xét',r=><>{r.review.comment}{!!r.review.hidden&&<small>Đã ẩn · {r.review.hiddenReason}</small>}</>],['Ngày đăng',r=>date(r.review.createdAt),'num'],['Phản hồi chủ nhà',r=>r.review.reply||'Chưa phản hồi'],['',r=><ReviewButton item={r} done={retry}/>]]}/>
      </section></>;
  }}</Data>;
}
function Reply({review,done}){
  const [open,setOpen]=useState(false);
  const label=review.reply?'Sửa phản hồi':'Phản hồi';
  return <><button className="btn mini" onClick={()=>setOpen(true)}>{label}</button>
    {open&&<Action title={label} label="Gửi phản hồi" description={review.comment} close={()=>setOpen(false)} done={done} success="Đã lưu phản hồi." validate={v=>v.reply.trim()?{}:{reply:'Vui lòng nhập phản hồi.'}} run={v=>replyReview(review.id,v.reply.trim())}>
      {errors=><Field as="textarea" name="reply" error={errors.reply} label="Phản hồi của bạn *" defaultValue={review.reply} rows={5} maxLength={2000}/>}
    </Action>}</>;
}
function OwnerList({rows,retry}){
  const [page,setPage]=useState(1);
  const replied=rows.filter(r=>r.reply).sort((a,b)=>b.repliedAt.localeCompare(a.repliedAt));
  return <div className="grid split start"><div className="stack">{!rows.length&&<Empty>Không có đánh giá phù hợp.</Empty>}
    {rows.slice((page-1)*8,page*8).map(r=><article key={r.id} className="card pad stack review">
      <div className="between wrap"><Person name={r.guestName} sub={r.homestayName+' · '+date(r.createdAt)}/><Stars rating={r.rating}/></div>
      <p>{r.comment}</p>{!!r.hidden&&<div className="notice err">Đã ẩn · {r.hiddenReason}</div>}
      {r.reply&&<div className="quote">{r.reply}</div>}
      <div className="between">{!r.hidden&&<ReportButton type="review" id={r.id}/>}<Reply review={r} done={retry}/></div>
    </article>)}
    {rows.length>8&&<div className="card"><Pages count={rows.length} page={page} setPage={setPage}/></div>}</div>
    <div className="stack"><Panel title="Phân bố đánh giá"><div className="rail dist">{[5,4,3,2,1].map(n=>{
      const count=rows.filter(r=>r.rating===n).length;
      return <div key={n} className="row"><b>{n}</b><Stars rating={n}/><div className="track grow"><span style={{width:(count/(rows.length||1)*100)+'%'}}/></div><b>{count}</b></div>;
    })}</div></Panel><Panel title="Phản hồi gần đây">{replied.length?replied.slice(0,3).map(r=><div key={r.id} className="rail"><Person name={r.guestName} sub={date(r.repliedAt)+' · '+r.homestayName}/><p className="quote">{r.reply}</p></div>):<Empty>Chưa có phản hồi.</Empty>}</Panel></div>
  </div>;
}
const stars={1:'1 sao',2:'2 sao',3:'3 sao',4:'4 sao',5:'5 sao'};
function AdminList(){
  const [home,setHome]=useState(''),[rating,setRating]=useState(''),[q,setQ]=useState(''),[view,setView]=useState(''),[page,setPage]=useState(1);
  const [selected,select]=useState(null);
  const update=set=>v=>{set(v);setPage(1);};
  const reviews=usePaged(adminReviews,{view,home,rating,q,page,limit:8});
  return <State resource={reviews}>{({data:rows,total,counts,homes,page:active},retry)=><section className="card">
    <Tabs values={{'':'Tất cả',reported:'Bị báo cáo',hidden:'Đã ẩn'}} active={view} onChange={update(setView)} counts={{'':counts.total,reported:counts.reported,hidden:counts.hidden}}/>
    <div className="filter"><Search value={q} onChange={update(setQ)} placeholder="Tìm khách, nội dung…"/><Select label="Homestay" value={home} choices={options(homes)} onChange={update(setHome)}/>
      <Select label="Số sao" choices={stars} value={rating} onChange={update(setRating)}/></div>
    <Table rows={rows} columns={[[ 'Homestay',r=>r.homestayName],['Khách',r=><Person name={r.guestName}/>,'guest-name'],['Sao',r=><Stars rating={r.rating}/>],['Nội dung',r=><div className="excerpt">{r.comment}{!!r.hidden&&<small>{r.hiddenReason}</small>}</div>],['Ngày',r=>date(r.createdAt),'num'],['Báo cáo',r=>r.reportCount?<span className="tag no">{r.reportCount}</span>:'—'],['Trạng thái',r=><Badge status={r.hidden?'hidden':'approved'}>{r.hidden?'Đã ẩn':'Hiện'}</Badge>],['',r=><button className="btn mini" onClick={()=>select(r)}>{r.hidden?'Hiện lại':'Ẩn'}</button>]]}/>
    <Pages count={total} page={active} setPage={setPage}/>
    {selected&&<Action title={selected.hidden?'Hiện lại đánh giá?':'Ẩn đánh giá?'} description={selected.homestayName+' · '+selected.comment}
      label={selected.hidden?'Hiện lại':'Xác nhận ẩn'} reason={!selected.hidden&&'Lý do ẩn *'} danger={!selected.hidden}
      run={v=>moderateReview(selected.id,!selected.hidden,v.reason?.trim())} close={()=>select(null)} done={retry} success="Đã cập nhật trạng thái đánh giá."/>}
  </section>}</State>;
}
export default function Reviews(){
  const {admin,guest}=useWorkspace();
  return <><Title>{guest?'Đánh giá của tôi':'Đánh giá'}</Title>{guest?<GuestReviews/>:admin?<AdminList/>:<OwnerReviews/>}</>;
}
function OwnerReviews(){
  const [home,setHome]=useState(''),[rating,setRating]=useState(''),[q,setQ]=useState(''),[view,setView]=useState('');
  return <Data load={ownerReviews}>{(rows,retry)=>{
    const filtered=rows.filter(r=>(!home||String(r.homestayId)===home)&&(!rating||r.rating===+rating)&&normalize([r.homestayName,r.guestName,r.comment]).includes(normalize(q))&&(!view||!r.reply));
    const average=rows.length?(rows.reduce((n,r)=>n+r.rating,0)/rows.length).toFixed(1):'—';
    return <><Metrics items={[[ 'star','Điểm trung bình',average,,'Trên thang 5 điểm'],['document','Đánh giá',rows.length,,'Từ khách đã lưu trú'],['chat','Chưa phản hồi',rows.filter(r=>!r.reply).length,,'Đã phản hồi '+rows.filter(r=>r.reply).length]]}/>
      <section className="card"><div className="filter"><Search value={q} onChange={setQ} placeholder="Tìm khách, nội dung…"/><Select label="Homestay" value={home} choices={Object.fromEntries(rows.map(r=>[r.homestayId,r.homestayName]))} onChange={setHome}/>
          <Select label="Số sao" choices={stars} value={rating} onChange={setRating}/>
          <label className="row sm"><input type="checkbox" checked={!!view} onChange={e=>setView(e.target.checked?'pending':'')}/>Chưa phản hồi</label>
        </div></section><OwnerList key={[home,rating,q,view].join('|')} rows={filtered} retry={retry}/></>;
  }}</Data>;
}
