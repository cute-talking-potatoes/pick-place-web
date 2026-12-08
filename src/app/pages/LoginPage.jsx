import { useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Camera } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthStatus } from '../components/RequireAuth';

export function loginDestination(user, from, signedUp = false) {
  const safeFrom = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.includes('\\') && from !== '/' ? from : null;
  if (user?.onboardingCompleted === false || (signedUp && user?.onboardingCompleted !== true)) return '/onboarding';
  return safeFrom || '/main';
}

export function LoginPage() {
  const auth = useAuth();
  const location = useLocation();
  const [isLogin, setIsLogin] = useState(true);
  const [values, setValues] = useState({ userId: '', email: '', nickname: '', password: '', passwordConfirm: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  if (auth.status === 'loading' || auth.status === 'error') return <AuthStatus />;
  if (auth.status === 'authenticated') return <Navigate replace to={loginDestination(auth.user, location.state?.from, !isLogin)} />;

  function changeMode(login) {
    setIsLogin(login);
    setError('');
    setValues((old) => ({ ...old, password: '', passwordConfirm: '' }));
  }
  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    setError('');
    const normalized = { ...values, userId: values.userId.trim().toLowerCase(), email: values.email.trim().toLowerCase(), nickname: values.nickname.trim() };
    if (!/^[a-z0-9]+$/.test(normalized.userId)) { setError('아이디는 영문 소문자와 숫자만 입력해 주세요.'); return; }
    if (!isLogin) {
      if (normalized.password !== normalized.passwordConfirm) { setError('비밀번호 확인이 일치하지 않습니다.'); return; }
      if (!/[a-zA-Z]/.test(normalized.password) || !/[0-9]/.test(normalized.password)) { setError('비밀번호는 영문과 숫자를 모두 포함해 주세요.'); return; }
      if (!normalized.nickname) { setError('닉네임을 입력해 주세요.'); return; }
    }
    submitting.current = true;
    setPending(true);
    try { await (isLogin ? auth.login(normalized) : auth.signUp(normalized)); }
    catch (failure) { setError(failure.message); }
    finally { submitting.current = false; setPending(false); }
  }
  function field(name, label, type = 'text', options = {}) {
    return <div>
      <label htmlFor={name} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <Input id={name} name={name} type={type} value={values[name]} required disabled={pending}
        onChange={(event) => setValues((old) => ({ ...old, [name]: event.target.value }))}
        className="h-12" {...options} />
    </div>;
  }
  return <div className="min-h-screen bg-gradient-to-br from-[#FFFBB1]/30 via-white to-[#D8E983]/20 flex items-center justify-center px-4 py-10">
    <div className="w-full max-w-md">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl shadow-lg mb-4" style={{ background: 'linear-gradient(135deg, #A5C89E 0%, #AEB877 100%)' }}>
          <Camera className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-3xl font-bold mb-2" style={{ color: '#AEB877' }}>픽플</h1>
        <p className="text-gray-600">나만의 특별한 장소를 찾아보세요</p>
      </div>
      <div className="bg-white rounded-2xl shadow-xl p-8">
        <div className="flex gap-2 mb-6" role="group" aria-label="로그인 또는 회원가입">
          <Button type="button" variant={isLogin ? 'default' : 'outline'} className="flex-1" aria-pressed={isLogin} disabled={pending} onClick={() => changeMode(true)}>로그인</Button>
          <Button type="button" variant={!isLogin ? 'default' : 'outline'} className="flex-1" aria-pressed={!isLogin} disabled={pending} onClick={() => changeMode(false)}>회원가입</Button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4" aria-label={isLogin ? '로그인 폼' : '회원가입 폼'} aria-busy={pending}>
          {field('userId', '아이디', 'text', { autoComplete: 'username', autoCapitalize: 'none', maxLength: 50 })}
          {!isLogin && field('email', '이메일', 'email', { autoComplete: 'email' })}
          {!isLogin && field('nickname', '닉네임', 'text', { autoComplete: 'nickname', maxLength: 50 })}
          {field('password', '비밀번호', 'password', { autoComplete: isLogin ? 'current-password' : 'new-password', ...(!isLogin ? { minLength: 8, maxLength: 72 } : {}) })}
          {!isLogin && <p className="text-xs text-gray-500">8~72자, 영문과 숫자를 포함해 주세요.</p>}
          {!isLogin && field('passwordConfirm', '비밀번호 확인', 'password', { autoComplete: 'new-password', minLength: 8, maxLength: 72 })}
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <Button type="submit" disabled={pending} className="w-full h-12" style={{ background: 'linear-gradient(90deg, #A5C89E 0%, #AEB877 100%)' }}>
            {pending ? '처리 중…' : isLogin ? '로그인하기' : '가입하기'}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-gray-500">소셜 로그인과 비밀번호 찾기는 준비 중이에요.</p>
      </div>
      {!isLogin && <p className="mt-6 text-center text-xs text-gray-500">
        계속 진행하면 이용약관 및 개인정보처리방침에 동의하는 것으로 간주됩니다.
      </p>}
    </div>
  </div>;
}
