import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';

export function AuthStatus() {
  const { status, error, restore } = useAuth();
  return <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-4">
    {status === 'loading' ? <p role="status">로그인 상태를 확인하고 있어요.</p> : <>
      <p role="alert">{error}</p>
      <button className="rounded-lg border px-4 py-2" onClick={restore}>다시 시도</button>
    </>}
  </main>;
}
export function RequireAuth() {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === 'loading' || status === 'error') return <AuthStatus />;
  if (status !== 'authenticated') return <Navigate to="/" replace state={{ from: location.pathname + location.search + location.hash }} />;
  if (user?.onboardingCompleted === false && location.pathname !== '/onboarding') return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}
