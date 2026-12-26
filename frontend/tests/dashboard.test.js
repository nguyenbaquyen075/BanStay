import assert from 'node:assert/strict';
import test from 'node:test';
import * as demo from '../src/lib/demoStore.js';
import { demoPassword } from '../src/lib/demoFixture.js';
import { csvCell, occupancy, percent } from '../src/lib/dashboard.js';

function database(t){
  const data=new Map();
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  return data;
}
const login=(id,password=demoPassword)=>demo.login({email:id+'@banstay.example',password});

test('Demo – Đánh giá theo kỳ ở, phản hồi, ẩn và hiện lại có phân quyền',async t=>{
  const db=database(t);
  await login('khach1');
  const key='banstay.demo.v2';
  const seed=JSON.parse(db.get(key));
  const booking=seed.requests.find(r=>r.status==='accepted');
  const fields={rating:5,comment:'Rất sạch'};
  await assert.rejects(demo.createReview(booking.id,fields),/kết thúc/);
  Object.assign(booking,{checkIn:'2020-01-01',checkOut:'2020-01-03'});
  db.set(key,JSON.stringify(seed));
  const review=await demo.createReview(booking.id,fields);
  await assert.rejects(demo.createReview(booking.id,fields),/đã đánh giá/);
  await demo.editReview(review.id,{rating:4});
  await login('chu1');
  await assert.rejects(demo.replyReview(review.id,'Cảm ơn'));
  await login(booking.ownerId);
  await demo.replyReview(review.id,'Hẹn gặp lại');
  assert.equal((await demo.ownerReviews())[0].rating,4);
  await login('admin');
  await assert.rejects(demo.moderateReview(review.id,true,''),/lý do/);
  await demo.moderateReview(review.id,true,'Kiểm tra');
  assert.equal((await demo.homeReviews(booking.slug)).summary.count,0);
  await demo.moderateReview(review.id,false);
  const {data,summary}=await demo.homeReviews(booking.slug);
  assert.deepEqual(summary,{count:1,average:4});
  assert.equal(data[0].reply,'Hẹn gặp lại');
  await login(booking.guestId);
  assert.equal((await demo.listMyRequests()).find(r=>r.id===booking.id).canReview,false);
});
test('Demo – Hồ sơ, lịch sử đăng nhập, đổi mật khẩu và link đặt lại dùng một lần',async t=>{
  database(t);
  const user=await login('khach1');
  await demo.updateProfile({name:'Khách mới',phone:'0912345678'});
  assert.equal((await demo.currentUser()).phone,'0912345678');
  await demo.changePassword({currentPassword:demoPassword,newPassword:'NewTest1234'});
  await demo.logout();
  await assert.rejects(login('khach1'));
  await login('khach1','NewTest1234');
  assert.deepEqual((await demo.loginHistory()).map(r=>r.success),[true,false,true]);
  const result=await demo.forgotPassword(user.email);
  const token=new URL(result.demoLink,'https://banstay.test').searchParams.get('token');
  await demo.resetPassword(token,'Reset1234');
  assert.equal(await demo.currentUser(),null);
  await assert.rejects(demo.resetPassword(token,'Reset1234'),/hết hạn/);
  assert.equal((await login('khach1','Reset1234')).name,'Khách mới');
});
test('Báo cáo – Chỉ tính đêm đã nhận giao với kỳ, không tính ngày trả và xử lý mẫu số 0',()=>{
  const homes=[{roomTypes:[{quantity:3},{quantity:2}]}];
  const stay={status:'accepted',rooms:2,checkIn:'2030-06-20',checkOut:'2030-07-03'};
  const rows=[stay,{...stay,status:'pending'},{...stay,checkOut:'2030-07-01'}];
  assert.equal(occupancy(rows,homes,'2030-07-01','2030-07-05'),'20%');
  assert.equal(occupancy(rows,[],'2030-07-01','2030-07-05'),'—');
  assert.equal(percent(12,24),'50%');
  assert.equal(percent(0,0),'—');
  assert.equal(csvCell('=1,"x"'),'"\'=1,""x"""');
});
