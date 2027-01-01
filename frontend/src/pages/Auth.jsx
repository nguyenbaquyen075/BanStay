import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { isStatic, login, register, forgotPassword, resetPassword } from '../lib/store';
import { demoAccounts } from '../lib/demoAccounts';
import Icon from '../components/Icon';
import { bases, useSeason } from '../components/AccountState';
import { useSession } from '../components/Session';
import { Brand } from '../components/Header';
import SeasonDrift from '../components/SeasonDrift';
import AuthWind from '../components/AuthWind';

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

const required = { name: 'nhập họ tên', email: 'nhập email', password: 'nhập mật khẩu', repeat: 'nhập lại mật khẩu' };

const benefits = [
  ['chatDots', 'Nhắn tin với chủ homestay'],
  ['calendarDots', 'Theo dõi yêu cầu đặt phòng'],
  ['heart', 'Lưu homestay yêu thích'],
];

function AuthArtwork({ season }) {
  return <div className="auth-photo">
    <span className="season-air" aria-hidden="true"><SeasonDrift season={season} /></span>
    <Brand />
    <h2>Một tài khoản,<br />trọn chuyến <img src="/images/auth/ha-giang.webp" alt="Hà Giang" /></h2>
    <svg className="auth-flight" aria-hidden="true" viewBox="0 0 210 96" fill="none" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5">
      <path fill="white" fillRule="evenodd" stroke="none" d="M13 88Q2 75 2 69a11 11 0 0 1 22 0q0 6-11 19Zm0-13a6 6 0 1 0 0-12 6 6 0 1 0 0 12Z"/>
      <path strokeDasharray="6 6" d="M13 90C89 99 136 45 106 34S74 78 132 63Q155 57 168 40"/>
      <path d="m159 18 46-14-16 34-12-9-5 8-1-12-12-7Zm12 7 34-21-28 25"/>
    </svg>
    <svg className="auth-heart" aria-hidden="true" viewBox="0 0 70 48" fill="none" stroke="white" strokeLinecap="round">
      <path strokeWidth="3.5" d="M36 45C-1 12 29 8 35 28 47 2 66 15 36 45Z"/>
      <path strokeWidth="2.4" d="m13 19-8-3m12-3-6-7m12 4-2-6m30 5 4-7m2 10 8-6m-5 12 7-2"/>
    </svg>
    <ul>{benefits.map(([icon, text]) => <li key={icon}><Icon name={icon} size={24} /><span>{text}</span></li>)}</ul>
    <svg className="auth-tear" aria-hidden="true" viewBox="0 0 32 600" preserveAspectRatio="none">
      <defs>
        <filter id="auth-fibers">
          <feTurbulence type="fractalNoise" baseFrequency=".11 .065" numOctaves="3" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <path id="auth-edge" d="M10-6Q9 8 13 18L11 23 12 31 9 44 10 51Q14 62 10 75L7 81 8 95 6 102 7 112 4 128 7 135Q10 143 8 157L5 163 7 184 5 195 7 199 5 212 8 227 7 235Q4 250 6 266L10 276 8 285 11 291 10 311 13 319 10 339 11 346 8 350 9 365Q14 382 9 399L6 404 8 416 6 427 7 445 4 457Q4 476 8 484L7 491 9 497 7 512 11 532 9 542 12 551 10 569Q8 581 12 588L11 606H42V-6Z" />
      </defs>
      <g filter="url(#auth-fibers)" strokeLinejoin="round">
        <use href="#auth-edge" fill="#fffefa" stroke="#fff" strokeOpacity=".55" />
        <use href="#auth-edge" x="5" y="-4" fill="none" stroke="#efdfc8" strokeDasharray="9 4 2 6 15 22" />
        <use href="#auth-edge" x="10" y="3" fill="#fffbf6" stroke="#d5b687" strokeOpacity=".35" strokeWidth="2" />
      </g>
    </svg>
  </div>;
}

function AuthShell({ title, intro, children, recovery }) {
  const season = useSeason();
  const art = `/images/auth/${season}/`;
  return <main className="bk journal account-page auth-page" data-season={season} style={Object.fromEntries(
    ['backdrop', 'card', 'card-end', 'flowers', 'landscape', 'traveler'].map(name => ['--' + name, `url(${art}${name}.webp)`]))}>
    <AuthWind season={season} part="canh" />
    <img className="auth-still" src={`${art}gio-hoa-nen.webp`} alt="" />
    <div className="auth-frame">
      <AuthWind season={season} part="nguoi" />
      {season === 'xuan' && <AuthWind season={season} part="dao" />}
      <div className="auth-main">
        <header className={recovery ? 'auth-recovery' : undefined}><h1>{title}</h1><p>{intro}</p></header>
        {children}
        <Link className="auth-home" to="/">← Về trang chủ</Link>
      </div>
      <AuthArtwork season={season} />
    </div>
    <AuthWind season={season} part="hoa" />
    <small><Icon name="shield" size={26} />Chỉ dùng thông tin thử{isStatic && ' trên trình duyệt này'}, không nhập mật khẩu thật.</small>
  </main>;
}

function Field({ icon, label, name, children, ...input }) {
  return <div className="bk-field auth-field">
    <label htmlFor={'auth-' + name}>{label}</label>
    <span><Icon name={icon} size={20} /><input id={'auth-' + name} name={name} required {...input} />{children}</span>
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
    const empty = Object.keys(required).find(name => fields[name] !== undefined && !fields[name].trim());
    if (empty) {
      form.elements[empty].focus();
      return setError({ field: empty, message: `Vui lòng ${required[empty]}.` });
    }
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
  return <AuthShell title={title}
    intro={<>{signup ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
      <Link to={signup ? '/dang-nhap' : '/dang-ky'} replace state={state}>{signup ? 'Đăng nhập' : 'Đăng ký ngay'}</Link></>}>
    <form className="bk-stack" onSubmit={submit} noValidate onChange={() => setError(null)}>
      {state?.from && <p className="auth-note">{title} để tiếp tục. Lựa chọn của bạn sẽ được giữ lại.</p>}
      {signup && <>
        <fieldset className="account-roles"><legend>Bạn là</legend>
          {[['guest', 'user', 'Khách', 'Tìm và đặt phòng'], ['owner', 'home', 'Chủ homestay', 'Đăng nhà cho thuê']].map(([value, icon, label, hint], index) =>
            <label key={value}><input type="radio" name="role" value={value} defaultChecked={!index} />
              <Icon name={icon} size={22} /><span><strong>{label}</strong><small>{hint}</small></span></label>)}
        </fieldset>
        <Field icon="user" label="Họ tên" name="name" autoComplete="name" maxLength={60} placeholder="Nhập họ tên" {...feedback('name')} />
      </>}
      <Field icon="mail" label="Email" name="email" type="email" autoComplete="username" placeholder="Nhập địa chỉ email" {...feedback('email')} />
      <div className={signup ? 'auth-pair' : undefined}>
        <Field icon="lock" label="Mật khẩu" name="password" type={visible ? 'text' : 'password'} maxLength={128}
          autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? undefined : 'Nhập mật khẩu'}
          aria-describedby={signup ? 'password-rule' : undefined} {...feedback('password')}>
          <button className="auth-reveal" type="button" aria-pressed={visible} aria-label="Hiện mật khẩu" title={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => show(!visible)}><Icon name={visible ? 'eyeOff' : 'eye'} size={20} /></button>
        </Field>
        {signup && <Field icon="lock" label="Nhập lại mật khẩu" name="repeat" type={visible ? 'text' : 'password'} autoComplete="new-password" {...feedback('repeat')} />}
      </div>
      {signup ? <small id="password-rule">Mật khẩu từ 8 đến 128 ký tự, có cả chữ và số.</small>
        : <div className="bk-row auth-options">
          {!isStatic && <label title="Giữ đăng nhập trên máy này tối đa 7 ngày"><input type="checkbox" name="remember" />Ghi nhớ đăng nhập</label>}
          <Link to="/quen-mat-khau" state={state}>Quên mật khẩu?</Link>
        </div>}
      {error && <p className="bk-error" id="auth-error" role="alert"><Icon name="info" size={18} />{error.message}</p>}
      <button className="green" disabled={disabled} aria-busy={pending === 'form'}>{pending === 'form' ? 'Đang xử lý…' : <>{title}<Icon name="arrow" size={24} /></>}</button>
    </form>
    {!signup && demoAccounts.length > 0 && <details className="auth-demo">
      <summary><Icon name="user" size={22} />Tài khoản demo<Icon name="chevron" size={18} /></summary>
      <div>{demoAccounts.map(({ label, icon, email, password }) => (
        <button key={email} type="button" disabled={disabled} aria-busy={pending === email}
          onClick={() => authenticate({ email, password })}>
          <Icon name={icon} size={20} /><strong>{label}</strong>
          <small aria-live="polite">{pending === email ? 'Đang đăng nhập…' : email}</small>
        </button>
      ))}</div>
    </details>}
  </AuthShell>;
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
  return <AuthShell recovery title={reset?'Đặt lại mật khẩu':'Quên mật khẩu'}
    intro={<>Đã nhớ mật khẩu? <Link to="/dang-nhap" state={state}>Về đăng nhập</Link></>}>
    <form className="bk-stack" onSubmit={submit}>
      {result?<><p role="status">{result.message}</p>{result.demoLink&&<Link className="green" to={result.demoLink} state={state}>Đường dẫn demo</Link>}</>:<>
        {reset?<><Field icon="lock" label="Mật khẩu mới" name="password" type="password" autoComplete="new-password" maxLength={128} aria-describedby="password-rule"/>
        <Field icon="lock" label="Nhập lại mật khẩu mới" name="repeat" type="password" autoComplete="new-password" maxLength={128}/>
        <small id="password-rule">Mật khẩu từ 8 đến 128 ký tự, có cả chữ và số.</small></>:<>
        <p>Nhập email đã đăng ký để nhận đường dẫn đặt lại mật khẩu.</p>
        <Field icon="mail" label="Email" name="email" type="email" autoComplete="email" placeholder="Nhập địa chỉ email"/></>}
        {error&&<p role="alert" id="auth-error" className="bk-error"><Icon name="info" size={18}/>{error}</p>}
        <button disabled={busy} aria-busy={busy} className="green">{busy?'Đang xử lý…':<>{reset?'Đặt lại mật khẩu':'Gửi đường dẫn'}<Icon name="arrow" size={24}/></>}</button>
      </>}
    </form>
  </AuthShell>;
}
