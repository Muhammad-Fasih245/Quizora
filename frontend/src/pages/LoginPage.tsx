import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  GraduationCap,
  Lock,
  Mail,
  User as UserIcon,
} from 'lucide-react';
import { extractErrorMessage } from '../api/client';
import { LoginShowcaseGraph } from '../components/LoginShowcaseGraph';
import { PasswordInput } from '../components/PasswordInput';
import { getHomePathForRole } from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMAIL_DOMAINS = [
  '@gmail.com',
  '@quizora.edu',
  '@quizora.edu.pk',
  '@outlook.com',
  '@yahoo.com',
] as const;

type DomainChoice = (typeof EMAIL_DOMAINS)[number] | 'CUSTOM';

export const LoginPage: React.FC = () => {
  const { user, login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [selectedDomain, setSelectedDomain] =
    useState<DomainChoice>('@gmail.com');
  const [domainMenuOpen, setDomainMenuOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [registerRole, setRegisterRole] = useState<'STUDENT' | 'INSTRUCTOR'>(
    'STUDENT',
  );
  const [submitting, setSubmitting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const domainMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!domainMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        domainMenuRef.current &&
        !domainMenuRef.current.contains(e.target as Node)
      ) {
        setDomainMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDomainMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [domainMenuOpen]);

  const handleDomainSelect = (choice: DomainChoice) => {
    const trimmed = emailInput.trim();
    const atIdx = trimmed.indexOf('@');
    if (choice === 'CUSTOM') {
      const nextVal =
        selectedDomain !== 'CUSTOM' && trimmed && atIdx < 0
          ? `${trimmed}@`
          : trimmed;
      setSelectedDomain('CUSTOM');
      setEmailInput(nextVal);
    } else {
      const localPart = atIdx >= 0 ? trimmed.slice(0, atIdx) : trimmed;
      setSelectedDomain(choice);
      setEmailInput(localPart);
    }
    setDomainMenuOpen(false);
    requestAnimationFrame(() => emailInputRef.current?.focus());
  };

  const handleEmailInputChange = (raw: string) => {
    const atIdx = raw.indexOf('@');
    if (selectedDomain !== 'CUSTOM' && atIdx >= 0) {
      const localPart = raw.slice(0, atIdx);
      const suffix = raw.slice(atIdx).toLowerCase();
      const matchedPreset = EMAIL_DOMAINS.find((d) => d === suffix);
      if (matchedPreset) {
        setSelectedDomain(matchedPreset);
        setEmailInput(localPart);
        return;
      }
      if (suffix.includes('.')) {
        setSelectedDomain('CUSTOM');
        setEmailInput(raw);
        return;
      }
    }
    setEmailInput(raw);
  };

  const resolvedEmail = (() => {
    const trimmed = emailInput.trim();
    if (!trimmed) return '';
    if (selectedDomain === 'CUSTOM' || trimmed.includes('@')) {
      return trimmed;
    }
    return `${trimmed}${selectedDomain}`;
  })();

  useEffect(() => {
    if (user) {
      navigate(getHomePathForRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resolvedEmail)) {
      showToast(
        'warning',
        'Invalid Email',
        'Please enter a valid email address before continuing.',
      );
      emailInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const loggedUser = await login(resolvedEmail, password);
        showToast('success', 'Welcome back!', `Signed in as ${loggedUser.full_name}`);
        navigate(getHomePathForRole(loggedUser.role), { replace: true });
      } else {
        const created = await register({
          full_name: fullName,
          email: resolvedEmail,
          password,
          role: registerRole,
        });
        showToast('success', 'Account created', `Welcome to Quizora, ${created.full_name}!`);
        navigate(getHomePathForRole(created.role), { replace: true });
      }
    } catch (err) {
      showToast('error', 'Authentication Failed', extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen q-shell-bg flex flex-col lg:flex-row">
      {/* Left Showcase with Full-Bleed Animated Background Graph */}
      <div
        className="lg:w-1/2 relative overflow-hidden p-8 sm:p-12 lg:p-16 flex flex-col justify-between min-h-[340px] lg:min-h-screen text-white"
        style={{
          background:
            'linear-gradient(145deg, var(--q-hero-from) 0%, var(--q-hero-to) 100%)',
        }}
      >
        <LoginShowcaseGraph />

        <div className="relative z-10 flex items-center gap-3.5">
          <div
            className="h-12 w-12 rounded-2xl bg-white flex items-center justify-center shadow-lg"
            style={{ color: 'var(--q-accent)' }}
          >
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Quizora
            </h1>
            <p className="text-xs font-semibold text-white/75 tracking-wider uppercase">
              Smart Assessment Intelligence
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-xl my-auto py-8">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.1] text-white drop-shadow-xs">
            Adaptive quizzes,{' '}
            <span className="text-emerald-200">automated proctoring</span> &amp; AI
            calibration.
          </h2>
          <p className="mt-5 text-white/85 text-base sm:text-lg leading-relaxed max-w-lg">
            Empowering institutions with ACID-compliant exam grading, real-time
            browser integrity monitoring, and Random Forest difficulty
            calibration.
          </p>
        </div>

        <div className="relative z-10 text-xs font-medium text-white/60">
          Quizora Assessment Platform • Real-Time Proctoring &amp; ML Analytics
        </div>
      </div>

      {/* Right Spacious Auth Card */}
      <div className="lg:w-1/2 q-shell-bg flex items-center justify-center p-6 sm:p-12 lg:p-16">
        <div className="w-full max-w-[460px] q-card p-8 sm:p-10 lg:p-11 shadow-xl shadow-black/[0.05]">
          <div className="mb-8">
            <h3 className="text-3xl font-extrabold tracking-tight text-neutral-950">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h3>
            <p className="text-sm sm:text-base text-neutral-500 mt-2">
              {mode === 'login'
                ? 'Sign in to access your role-based assessment workspace.'
                : 'Register as a Student or Instructor to get started.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="h-4.5 w-4.5 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-neutral-300 text-sm sm:text-[15px] focus:outline-none focus:ring-2 focus:ring-neutral-900/20 focus:border-neutral-900"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                Email Address
              </label>
              <div
                ref={domainMenuRef}
                className="relative flex items-center rounded-2xl border border-neutral-300 bg-white focus-within:ring-2 focus-within:ring-neutral-900/20 focus-within:border-neutral-900 transition-all"
              >
                <Mail className="h-4.5 w-4.5 text-neutral-400 ml-4 shrink-0 pointer-events-none" />
                <input
                  ref={emailInputRef}
                  type={selectedDomain === 'CUSTOM' ? 'email' : 'text'}
                  required
                  autoComplete={selectedDomain === 'CUSTOM' ? 'email' : 'username'}
                  value={emailInput}
                  onChange={(e) => handleEmailInputChange(e.target.value)}
                  placeholder={
                    selectedDomain === 'CUSTOM'
                      ? 'name@custom-domain.com'
                      : 'username'
                  }
                  className="flex-1 min-w-0 bg-transparent pl-3 pr-2 py-3.5 text-sm sm:text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setDomainMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={domainMenuOpen}
                  className="inline-flex items-center gap-1 pl-3 pr-3.5 py-2.5 mr-1.5 rounded-xl border-l border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-xs font-semibold text-neutral-800 hover:text-black transition-colors shrink-0"
                >
                  <span>
                    {selectedDomain === 'CUSTOM' ? 'Custom' : selectedDomain}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-neutral-400 transition-transform duration-150 ${
                      domainMenuOpen ? 'rotate-180 text-neutral-900' : ''
                    }`}
                  />
                </button>

                {domainMenuOpen && (
                  <div
                    role="listbox"
                    className="absolute right-0 top-full mt-1.5 w-48 rounded-xl bg-white border border-neutral-200 shadow-xl shadow-neutral-200/70 py-1.5 z-30"
                  >
                    {EMAIL_DOMAINS.map((domain) => {
                      const active = selectedDomain === domain;
                      return (
                        <button
                          key={domain}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleDomainSelect(domain)}
                          className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between transition-colors ${
                            active
                              ? 'bg-neutral-100 text-neutral-950 font-bold'
                              : 'text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          <span>{domain}</span>
                          {active && (
                            <Check className="h-3.5 w-3.5 text-neutral-950" />
                          )}
                        </button>
                      );
                    })}
                    <div className="my-1 border-t border-neutral-100" />
                    <button
                      type="button"
                      role="option"
                      aria-selected={selectedDomain === 'CUSTOM'}
                      onClick={() => handleDomainSelect('CUSTOM')}
                      className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between transition-colors ${
                        selectedDomain === 'CUSTOM'
                          ? 'bg-neutral-100 text-neutral-950 font-bold'
                          : 'text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      <span>Custom email...</span>
                      {selectedDomain === 'CUSTOM' && (
                        <Check className="h-3.5 w-3.5 text-neutral-950" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                Password
              </label>
              <PasswordInput
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="py-3.5 rounded-2xl text-sm sm:text-[15px]"
                leftIcon={<Lock className="h-4.5 w-4.5" />}
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                  Account Role
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['STUDENT', 'INSTRUCTOR'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRegisterRole(r)}
                      className={`py-3 px-4 rounded-2xl text-xs sm:text-sm font-semibold transition-all ${
                        registerRole === r
                          ? 'q-accent-pill text-white'
                          : 'bg-[#F3F4F3] text-neutral-700 hover:bg-[#EAECEB]'
                      }`}
                    >
                      {r === 'STUDENT' ? 'Student' : 'Instructor'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="q-accent-btn w-full py-3.5 px-5 disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-sm mt-2"
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                  ? 'Sign In to Quizora'
                  : 'Create Account'}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-neutral-200/80 text-center text-sm text-neutral-600">
            {mode === 'login' ? (
              <>
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="font-bold hover:underline ml-1"
                  style={{ color: 'var(--q-accent-text)' }}
                >
                  Create account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-bold hover:underline ml-1"
                  style={{ color: 'var(--q-accent-text)' }}
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
