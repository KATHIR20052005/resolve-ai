import { useState, useEffect } from 'react';
import { ShieldCheck, Clock, Cpu, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { ResolveLogo } from '../components/ResolveLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { friendlyAuthError, validateAuthForm } from '../utils/authErrors.js';

const RESET_SUCCESS_MESSAGE =
  'If an account exists for this email, password reset instructions have been sent.';

const EMPTY_FIELD_ERRORS = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
};

const MODE_COPY = {
  login: {
    heading: 'Sign in to ResolveIQ',
    subtitle: 'Access your IT support workspace and tickets.',
    submitLabel: 'Sign in',
  },
  register: {
    heading: 'Create employee account',
    subtitle: 'Public registration grants the Employee role.',
    submitLabel: 'Create account',
  },
  reset: {
    heading: 'Reset password',
    subtitle: 'Enter your work email to receive a reset link.',
    submitLabel: 'Send reset link',
  },
};

export function LoginPage() {
  const { signInWithGoogle, loginWithEmail, registerWithEmail, resetPassword, authError, setAuthError } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'reset'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [notice, setNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState(EMPTY_FIELD_ERRORS);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramError = params.get('authError') || params.get('error');
    if (paramError === 'auth/invalid-action-code' || paramError === 'auth/expired-action-code') {
      setError(friendlyAuthError({ code: paramError }));
      setErrorCode(paramError);
    }
  }, []);

  useEffect(() => {
    if (authError && !error) {
      setError(authError);
    }
  }, [authError, error]);

  const clearFieldError = (field) => {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev));
  };

  const switchMode = (nextMode) => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMode(nextMode);
    setError('');
    setErrorCode('');
    setNotice('');
    setAuthError('');
    setFieldErrors(EMPTY_FIELD_ERRORS);
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleGoogle = async () => {
    setError('');
    setErrorCode('');
    setNotice('');
    setAuthError('');
    setFieldErrors(EMPTY_FIELD_ERRORS);
    setSubmitting(true);
    try {
      await signInWithGoogle({ rememberMe });
      // AppRoutes automatically redirects once onAuthStateChanged initializes user profile & role.
    } catch (err) {
      setErrorCode(err?.code || '');
      setError(friendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setErrorCode('');
    setNotice('');
    setAuthError('');

    const validation = validateAuthForm({ mode, name, email, password, confirmPassword });
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors || EMPTY_FIELD_ERRORS);
      return;
    }

    setFieldErrors(EMPTY_FIELD_ERRORS);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password, { rememberMe });
        // AppRoutes automatically redirects once onAuthStateChanged initializes user profile & role.
      } else if (mode === 'register') {
        await registerWithEmail({ name, email, password });
        setNotice('Account created. We sent a verification email to your inbox.');
      } else {
        await resetPassword(email);
        setNotice(RESET_SUCCESS_MESSAGE);
      }
    } catch (err) {
      if (mode === 'reset' && err?.code === 'auth/user-not-found') {
        setNotice(RESET_SUCCESS_MESSAGE);
      } else {
        setErrorCode(err?.code || '');
        setError(friendlyAuthError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeCopy = MODE_COPY[mode] || MODE_COPY.login;
  const baseInputClass =
    'w-full h-10 px-3 rounded-lg border bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white';
  const passwordInputClass =
    'w-full h-10 pl-3 pr-10 rounded-lg border bg-[#F4F7FB] dark:bg-[#0B1220] text-sm text-[#17233D] dark:text-white';
  const borderClass = (hasErr) =>
    hasErr ? 'border-[#F04438] dark:border-[#F87171]' : 'border-[#E1E7EF] dark:border-[#293953]';

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-[#0B1220]">
      {/* Left Enterprise Brand Panel */}
      <div className="hidden lg:flex lg:w-[46%] bg-[#131E36] text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <ResolveLogo size={38} />
          <div>
            <div className="text-lg font-bold leading-tight">ResolveIQ</div>
            <div className="text-[11px] tracking-[0.07em] text-[#AAB7CE] uppercase">
              Intelligent IT Service Management
            </div>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-balance">
            Intelligent IT support built for modern enterprise teams.
          </h1>
          <p className="text-sm leading-relaxed text-[#AAB7CE]">
            Smarter support. Faster resolutions. Streamline employee issue intake, automate triage and routing, track SLA deadlines live, and resolve incidents faster with AI-powered troubleshooting.
          </p>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#293953] text-[#5EEAD4] flex items-center justify-center shrink-0">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">AI triage & troubleshooting</div>
                <div className="text-xs text-[#AAB7CE] mt-0.5">
                  Structured category, priority, possible causes, and safe reply drafting.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#293953] text-[#818CF8] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">Real-time SLA monitoring</div>
                <div className="text-xs text-[#AAB7CE] mt-0.5">
                  Live countdowns, pause rules on waiting tickets, and breach alerts.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#293953] text-[#86EFAC] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">Role-based access & isolation</div>
                <div className="text-xs text-[#AAB7CE] mt-0.5">
                  Separate views and hardened Firestore rules for employees, engineers, and admins.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="text-xs text-[#AAB7CE]/80">
          ResolveIQ · Smarter support. Faster resolutions.
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          <div className="flex items-center gap-2.5 lg:hidden mb-8">
            <ResolveLogo size={34} />
            <div>
              <div className="text-base font-bold text-[#17233D] dark:text-white leading-tight">ResolveIQ</div>
              <div className="text-[10px] uppercase tracking-[0.07em] text-[#64748B]">Intelligent IT Service Management</div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#131E36] border border-[#E1E7EF] dark:border-[#293953] rounded-xl p-7">
            <h2 key={`heading-${mode}`} className="text-[22px] font-bold text-[#17233D] dark:text-white">
              <span>{activeCopy.heading}</span>
            </h2>
            <p key={`subtitle-${mode}`} className="text-sm text-[#64748B] dark:text-[#AAB7CE] mt-1">
              <span>{activeCopy.subtitle}</span>
            </p>

            {/* Primary Google Sign-In */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={submitting}
              className="mt-5 w-full h-11 rounded-lg border border-[#E1E7EF] dark:border-[#293953] bg-white dark:bg-[#0B1220] hover:bg-[#F4F7FB] dark:hover:bg-[#1E2C47] text-sm font-medium text-[#17233D] dark:text-white flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-[#64748B] dark:text-[#AAB7CE]">
              <div className="h-px flex-1 bg-[#E1E7EF] dark:bg-[#293953]" />
              <span>or with email</span>
              <div className="h-px flex-1 bg-[#E1E7EF] dark:bg-[#293953]" />
            </div>

            {error ? (
              <div
                key={`auth-error-${errorCode || 'generic'}`}
                role="alert"
                className="mb-4 rounded-lg bg-[#FEE9E7] dark:bg-[#3D1816] border border-[#F8C8C4] dark:border-[#7F1D1D] px-3 py-2.5 text-xs text-[#B42318] dark:text-[#FCA5A5] space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
                {(errorCode === 'auth/email-already-in-use' || errorCode === 'auth/account-exists-with-different-credential') && (
                  <div key="auth-error-actions" className="flex flex-wrap items-center gap-3 pl-6">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold underline hover:opacity-80"
                    >
                      <span>Switch to Sign in</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="font-semibold underline hover:opacity-80"
                    >
                      <span>Reset password</span>
                    </button>
                  </div>
                )}
              </div>
            ) : null}

            {notice ? (
              <div
                key="auth-notice"
                role="status"
                className="mb-4 rounded-lg bg-[#E4F5F2] dark:bg-[#0B2D2E] border border-[#BDE5DE] dark:border-[#145355] px-3 py-2.5 text-xs text-[#087F83] dark:text-[#5EEAD4] flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            ) : null}

            {/* Keyed shell ensures mode switches replace the form cleanly even when browser autofill or translation extensions mutate nodes near password inputs. */}
            <div key={`form-shell-${mode}`}>
              <form key={`form-${mode}`} onSubmit={handleSubmit} noValidate className="space-y-4">
                {mode === 'register' && (
                  <div key="field-name">
                    <label htmlFor="auth-name" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        clearFieldError('name');
                      }}
                      placeholder="Alex Morgan"
                      autoComplete="name"
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                      className={`${baseInputClass} ${borderClass(fieldErrors.name)}`}
                    />
                    {fieldErrors.name ? (
                      <p id="auth-name-error" role="alert" className="mt-1 text-xs text-[#B42318] dark:text-[#FCA5A5]">
                        <span>{fieldErrors.name}</span>
                      </p>
                    ) : null}
                  </div>
                )}

                <div key="field-email">
                  <label htmlFor="auth-email" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                    Work email
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError('email');
                    }}
                    placeholder="name@company.com"
                    autoComplete="email"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                    className={`${baseInputClass} ${borderClass(fieldErrors.email)}`}
                  />
                  {fieldErrors.email ? (
                    <p id="auth-email-error" role="alert" className="mt-1 text-xs text-[#B42318] dark:text-[#FCA5A5]">
                      <span>{fieldErrors.email}</span>
                    </p>
                  ) : null}
                </div>

                {mode !== 'reset' && (
                  <div key="field-password">
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0]">
                        Password
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('reset')}
                          className="text-xs font-medium text-[#4D54D6] hover:underline"
                        >
                          <span>Forgot password?</span>
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError('password');
                        }}
                        placeholder="••••••••"
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                        className={`${passwordInputClass} ${borderClass(fieldErrors.password)}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#17233D] dark:text-[#AAB7CE] dark:hover:text-white"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password ? (
                      <p id="auth-password-error" role="alert" className="mt-1 text-xs text-[#B42318] dark:text-[#FCA5A5]">
                        <span>{fieldErrors.password}</span>
                      </p>
                    ) : null}
                  </div>
                )}

                {mode === 'register' && (
                  <div key="field-confirm-password">
                    <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-[#17233D] dark:text-[#E2E8F0] mb-1.5">
                      Confirm password
                    </label>
                    <div className="relative">
                      <input
                        id="auth-confirm-password"
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          clearFieldError('confirmPassword');
                        }}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        aria-invalid={Boolean(fieldErrors.confirmPassword)}
                        aria-describedby={fieldErrors.confirmPassword ? 'auth-confirm-password-error' : undefined}
                        className={`${passwordInputClass} ${borderClass(fieldErrors.confirmPassword)}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#17233D] dark:text-[#AAB7CE] dark:hover:text-white"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.confirmPassword ? (
                      <p id="auth-confirm-password-error" role="alert" className="mt-1 text-xs text-[#B42318] dark:text-[#FCA5A5]">
                        <span>{fieldErrors.confirmPassword}</span>
                      </p>
                    ) : null}
                  </div>
                )}

                {mode === 'login' && (
                  <label key="field-remember" className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#AAB7CE] select-none cursor-pointer">
                    <input
                      id="auth-remember"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-[#E1E7EF] dark:border-[#293953] accent-[#4D54D6]"
                    />
                    <span>Keep me signed in on this device</span>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-10 rounded-lg bg-[#4D54D6] hover:bg-[#4046BD] text-white text-sm font-medium transition-colors disabled:opacity-60"
                >
                  <span key={`submit-label-${mode}-${submitting ? 'busy' : 'idle'}`}>
                    {submitting ? 'Please wait...' : activeCopy.submitLabel}
                  </span>
                </button>
              </form>
            </div>

            <div className="mt-5 text-center text-xs text-[#64748B] dark:text-[#AAB7CE]">
              {mode === 'login' ? (
                <div key="footer-login">
                  <span>Need an account? </span>
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-[#4D54D6] hover:underline"
                  >
                    <span>Register as employee</span>
                  </button>
                </div>
              ) : (
                <div key="footer-other">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#4D54D6] hover:underline"
                  >
                    <span>Back to sign in</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
