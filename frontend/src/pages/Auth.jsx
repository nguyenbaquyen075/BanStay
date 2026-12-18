import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { isStatic, login, register, forgotPassword, resetPassword } from '../lib/store';
import { demoAccounts } from '../lib/demoAccounts';
import Icon from '../components/Icon';
import { bases } from '../components/AccountState';
import { useSession } from '../components/Session';
import { Brand } from '../components/Header';

function authTarget(role, from) {
  const base = bases[role];
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.includes('\\')) return base;
  const path = from.split(/[?#]/, 1)[0].toLowerCase().replace(/\/+$/, '');
  if (!path || /^\/(dang-nhap|dang-ky|quen-mat-khau|dat-lai-mat-khau)$/.test(path)) return base;
  if (path === '/dat-cho' && role !== 'guest') return base;
  if (path === '/tin-nhan' && role === 'admin') return base;
  const area = Object.values(bases).find(root => path === root || path.startsWith(root + '/'));
  return area && area !== base ? base : from;
}

function AuthNav() {
  return <div className="bk-row">
    <Brand />
    <Link to="/">← Về trang chủ</Link>
  </div>;
}

export default function Auth({ signup = false }) {
  const { user, setUser } = useSession();
  const { state } = useLocation();
  const [visible, show] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(null);
  const disabled = pending !== null || user === undefined;
  const title = signup ? 'Đăng ký' : 'Đăng nhập';
  if (user) return <Navigate replace to={authTarget(user.role, state?.from)} />;
  function submit(e) {
    e.preventDefault();
    if (disabled) return;
    const form = e.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    if (signup && fields.password !== fields.repeat) {
      form.elements.repeat.focus();
      return setError({ field: 'repeat', message: 'Mật khẩu nhập lại chưa khớp.' });
    }
    authenticate(fields, form);
  }
  async function authenticate(fields, form) {
    setError(null);
    setPending(form ? 'form' : fields.email);
    try { setUser(await (signup ? register(fields) : login(fields))); }
    catch (err) {
      setError(err);
      setPending(null);
      if (err.field) form?.elements.namedItem(err.field)?.focus();
    }
  }
  const feedback = name => error?.field === name ? { 'aria-invalid': true, 'aria-describedby': 'auth-error' } : {};
  return <main className="bk journal account-page auth-page">
    <AuthNav />
    <form className="bk-card bk-stack" onSubmit={submit} noValidate onChange={() => setError(null)}>
      <h1>{title}</h1>
      {state?.from && <p>{title} để tiếp tục. Lựa chọn của bạn sẽ được giữ lại.</p>}
      {signup && <>
        <fieldset className="account-roles"><legend>Loại tài khoản</legend>
          <label><input type="radio" name="role" value="guest" defaultChecked /> Khách</label>
          <label><input type="radio" name="role" value="owner" /> Chủ homestay</label>
        </fieldset>
        <label className="bk-field">Họ tên<input autoComplete="name" name="name" maxLength={60} required {...feedback('name')} /></label>
      </>}
      <label className="bk-field">Email<input autoComplete="username" name="email" type="email" required {...feedback('email')} /></label>
      <label className="bk-field">Mật khẩu{signup && ' (8–128 ký tự, có chữ và số)'}
        <input autoComplete={signup ? 'new-password' : 'current-password'} name="password" maxLength={128} type={visible?'text':'password'} required {...feedback('password')} /></label>
      <div className="bk-row"><button className="auth-reveal" type="button" aria-pressed={visible} onClick={()=>show(!visible)}><Icon name="eye" size={18}/>{visible?'Ẩn':'Hiện'} mật khẩu</button>{!signup&&<Link to="/quen-mat-khau" state={state}>Quên mật khẩu?</Link>}</div>
      {signup && <label className="bk-field">Nhập lại mật khẩu
        <input autoComplete="new-password" name="repeat" type="password" required {...feedback('repeat')} /></label>}
      <small>Bản demo – dữ liệu giả lập. Chỉ dùng thông tin và mật khẩu thử{isStatic && ' trên trình duyệt này'}.</small>
      {error && <p className="bk-error" id="auth-error" role="alert">{error.message}</p>}
      <button className="green" disabled={disabled}>{pending === 'form' ? 'Đang xử lý…' : title}</button>
      <p>{signup ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
        <Link to={signup ? '/dang-nhap' : '/dang-ky'} replace state={state}>{signup ? 'Đăng nhập' : 'Đăng ký'}</Link></p>
    </form>
    {!signup && demoAccounts.length > 0 && <section className="bk-card bk-stack auth-demo" aria-labelledby="demo-title">
      <h2 id="demo-title">Tài khoản demo – bấm để đăng nhập ngay</h2>
      {demoAccounts.map(({ label, icon, email, password }) => (
        <button key={email} type="button" disabled={disabled} aria-busy={pending === email}
          onClick={() => authenticate({ email, password })}>
          <Icon name={icon} />
          <span><strong>{label}</strong><small aria-live="polite">{pending === email ? 'Đang đăng nhập…' : email}</small></span>
          <Icon name="right" size={16} />
        </button>
      ))}
      <small>Dữ liệu giả lập, chỉ để chạy thử</small>
    </section>}
  </main>;
}

export function Recovery({reset=false}){
  const [params]=useSearchParams();
  const {state}=useLocation();
  const {user,setUser}=useSession();
  const [result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e){
    e.preventDefault();if(busy)return;
    const {email,password,repeat}=Object.fromEntries(new FormData(e.currentTarget));
    if(reset&&password!==repeat)return setError('Mật khẩu nhập lại chưa khớp.');
    setBusy(true);setError('');
    try{
      if(reset){
        await resetPassword(params.get('token'),password);
        if(user){const {currentUser}=await import('../lib/store');setUser(await currentUser().catch(()=>null));}
        setResult({message:'Đã đặt lại mật khẩu. Bạn có thể đăng nhập ngay.'});
      }else setResult(await forgotPassword(email));
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <main className="bk journal account-page auth-page">
    <AuthNav />
    <form className="bk-card bk-stack" onSubmit={submit}>
      <h1>{reset?'Đặt lại mật khẩu':'Quên mật khẩu'}</h1>
      {result?<><p role="status">{result.message}</p>{result.demoLink&&<Link className="green" to={result.demoLink} state={state}>Đường dẫn demo</Link>}</>:<>
        {reset?<><label className="bk-field">Mật khẩu mới (8–128 ký tự, có chữ và số)<input type="password" name="password" required autoComplete="new-password" maxLength={128}/></label>
        <label className="bk-field">Nhập lại mật khẩu mới<input type="password" name="repeat" required autoComplete="new-password" maxLength={128}/></label></>:<label className="bk-field">Email<input type="email" name="email" autoComplete="email" required/></label>}
        {error&&<p role="alert" className="bk-error">{error}</p>}
        <button disabled={busy} className="green">{busy?'Đang xử lý…':reset?'Đặt lại mật khẩu':'Gửi đường dẫn'}</button>
      </>}<Link to="/dang-nhap" state={state}>Về đăng nhập</Link>
    </form>
  </main>;
}
