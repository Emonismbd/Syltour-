import React, { useEffect, useState } from 'react';
import {
  AuthSplitLayout,
  evaluatePasswordStrength,
  GoogleAuthButton,
  PasswordField,
  PasswordStrengthMeter,
  RoleSelectionCards,
} from '../components/AuthPrimitives';
import { SylTourLogo } from '../components/SylTourLogo';
import {
  auth,
  checkEmailVerified,
  fetchOrCreateUserProfile,
  getFriendlyAuthError,
  loginWithEmail,
  logoutUser,
  registerWithEmail,
  resendVerificationEmail,
  SelectableRole,
  sendPasswordReset,
  signInWithGoogle,
} from '../lib/firebase';
import { PageRoute, UserProfile } from '../types/syltour';

const JAFLONG_VERTICAL_IMAGE = '/src/assets/images/auth_sylhet_jaflong_1795847216641.jpg';
const TEA_MIST_VERTICAL_IMAGE = '/src/assets/images/auth_sylhet_tea_mist_1795847217043.jpg';

const COUNTRY_CODES = [
  { code: '+880', label: '+880' },
  { code: '+1', label: '+1' },
  { code: '+44', label: '+44' },
  { code: '+91', label: '+91' },
  { code: '+65', label: '+65' },
  { code: '+971', label: '+971' },
  { code: '+61', label: '+61' },
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AuthPageBaseProps {
  onNavigate: (page: PageRoute) => void;
  onAuthenticated: (profile: UserProfile) => void;
}

/* -------------------------------------------------------------------------- */
/* 1. LOGIN PAGE                                                              */
/* -------------------------------------------------------------------------- */
interface LoginPageProps extends AuthPageBaseProps {
  onNeedsVerification: (email: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onNavigate,
  onAuthenticated,
  onNeedsVerification,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [touched, setTouched] = useState<{ email?: boolean; password?: boolean }>({});

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successName, setSuccessName] = useState<string | null>(null);

  const emailError =
    touched.email && !email.trim()
      ? 'Please enter your email address.'
      : touched.email && !EMAIL_REGEX.test(email.trim())
      ? 'Please enter a valid email address.'
      : null;

  const passwordError =
    touched.password && !password ? 'Please enter your password.' : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ email: true, password: true });
    setFormError(null);

    if (!email.trim() || !EMAIL_REGEX.test(email.trim()) || !password) {
      setFormError('Please provide both a valid email address and your password.');
      return;
    }

    setLoading(true);
    try {
      const { user, profile } = await loginWithEmail(email, password, rememberMe);
      if (!user.emailVerified) {
        onNeedsVerification(user.email || email.trim());
        onNavigate('auth-verify');
        return;
      }
      setSuccessName(profile.name);
      onAuthenticated(profile);
    } catch (err) {
      setFormError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      const { profile } = await signInWithGoogle('tourist');
      setSuccessName(profile.name);
      onAuthenticated(profile);
    } catch (err) {
      if (auth.currentUser?.emailVerified) {
        try {
          const profile = await fetchOrCreateUserProfile(auth.currentUser, {
            authProvider: 'google',
          });
          setSuccessName(profile.name);
          onAuthenticated(profile);
          return;
        } catch {
          // Fall through to surface original error
        }
      }
      setFormError(getFriendlyAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      image={JAFLONG_VERTICAL_IMAGE}
      imageAlt="Jaflong mountains and transparent turquoise Piyain river in Sylhet, Bangladesh"
      locationLabel="Explore Sylhet, Bangladesh · Jaflong"
      heroTitle="Your Next Adventure Starts Here."
      heroSubtitle="Discover breathtaking destinations, find your perfect stay, and explore Sylhet with confidence."
      onNavigate={onNavigate}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-2.5 lg:hidden">
          <SylTourLogo variant="dark" size={28} />
          <span className="font-headline-sm text-headline-sm text-primary font-bold">
            SylTour
          </span>
        </div>

        <div>
          <h2 className="font-headline-lg text-headline-lg text-primary font-semibold">
            Welcome Back
          </h2>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">
            Sign in to continue your journey with SylTour.
          </p>
        </div>

        {successName ? (
          <div className="rounded-xl bg-primary-fixed/60 border border-primary/20 p-5 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[26px]">verified</span>
            </div>
            <div>
              <h3 className="font-headline-sm text-headline-sm text-primary font-semibold">
                Signed In Successfully
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant mt-1">
                Welcome back, <strong>{successName}</strong>. Redirecting you to Greater Sylhet...
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
            >
              Continue to SylTour
            </button>
          </div>
        ) : (
          <>
            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-error-container/70 border border-error/25 px-4 py-3 flex items-start gap-2.5 text-on-error-container"
              >
                <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5">
                  error
                </span>
                <p className="font-body-sm text-body-sm font-medium">{formError}</p>
              </div>
            )}

            <GoogleAuthButton
              loading={googleLoading}
              disabled={loading}
              label="Continue with Google"
              onClick={handleGoogleLogin}
            />

            <div className="relative flex items-center gap-3">
              <div className="h-px flex-1 bg-outline-variant/50" />
              <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
                or sign in with email
              </span>
              <div className="h-px flex-1 bg-outline-variant/50" />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="block font-label-md text-label-md text-on-surface mb-1"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(emailError)}
                  className={`w-full bg-surface-container-low rounded-xl px-4 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline border transition-all focus:outline-none focus:bg-surface-container-lowest ${
                    emailError
                      ? 'border-error focus:ring-2 focus:ring-error/25'
                      : 'border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20'
                  }`}
                />
                {emailError && (
                  <p className="mt-1 font-body-sm text-body-sm text-error flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">error</span>
                    <span>{emailError}</span>
                  </p>
                )}
              </div>

              <PasswordField
                id="login-password"
                label="Password"
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  if (!touched.password) setTouched((t) => ({ ...t, password: true }));
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                error={passwordError}
              />

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-primary cursor-pointer"
                  />
                  <span className="font-body-sm text-body-sm text-on-surface-variant font-medium">
                    Remember Me
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => onNavigate('auth-forgot')}
                  className="font-label-md text-label-md text-tertiary hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full py-3 px-5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-1"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>
            </form>
          </>
        )}

        <p className="text-center font-body-md text-body-md text-on-surface-variant pt-2 border-t border-outline-variant/30">
          Don&apos;t have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('auth-signup')}
            className="text-primary font-semibold hover:underline cursor-pointer"
          >
            Create Account
          </button>
        </p>
      </div>
    </AuthSplitLayout>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. SIGN UP PAGE (Compact 2-Column Editorial Layout)                          */
/* -------------------------------------------------------------------------- */
interface SignUpPageProps extends AuthPageBaseProps {
  onRegisteredNeedsVerify: (email: string) => void;
  onOpenPolicy: (topic: 'privacy' | 'terms') => void;
}

export const SignUpPage: React.FC<SignUpPageProps> = ({
  onNavigate,
  onAuthenticated,
  onRegisteredNeedsVerify,
  onOpenPolicy,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+880');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<SelectableRole>('tourist');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [registeredProfile, setRegisteredProfile] = useState<UserProfile | null>(null);

  const strength = evaluatePasswordStrength(password);

  const nameError =
    touched.fullName && fullName.trim().length < 2
      ? 'At least 2 characters required.'
      : null;

  const emailError =
    touched.email && !email.trim()
      ? 'Email is required.'
      : touched.email && !EMAIL_REGEX.test(email.trim())
      ? 'Enter a valid email address.'
      : null;

  const phoneError =
    touched.phone && phoneDigits.trim().length < 6
      ? 'Enter a valid phone number.'
      : null;

  const passwordError =
    touched.password && strength.score < 5
      ? 'Complete all 5 rules below.'
      : null;

  const confirmError =
    touched.confirmPassword && confirmPassword !== password
      ? 'Passwords do not match.'
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({
      fullName: true,
      email: true,
      phone: true,
      password: true,
      confirmPassword: true,
      terms: true,
    });
    setFormError(null);

    if (
      fullName.trim().length < 2 ||
      !EMAIL_REGEX.test(email.trim()) ||
      phoneDigits.trim().length < 6 ||
      strength.score < 5 ||
      confirmPassword !== password
    ) {
      setFormError('Please check the highlighted fields before creating your account.');
      return;
    }

    if (!acceptedTerms) {
      setFormError('Please agree to the Terms of Service and Privacy Policy to continue.');
      return;
    }

    setLoading(true);
    try {
      const { profile } = await registerWithEmail({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: `${countryCode} ${phoneDigits.trim()}`,
        password,
        requestedRole: selectedRole,
      });
      setRegisteredProfile(profile);
      onRegisteredNeedsVerify(profile.email);
    } catch (err) {
      setFormError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setFormError(null);
    setGoogleLoading(true);
    try {
      const { profile } = await signInWithGoogle(selectedRole);
      setRegisteredProfile(profile);
      onAuthenticated(profile);
    } catch (err) {
      if (auth.currentUser?.emailVerified) {
        try {
          const profile = await fetchOrCreateUserProfile(auth.currentUser, {
            requestedRole: selectedRole,
            authProvider: 'google',
          });
          setRegisteredProfile(profile);
          onAuthenticated(profile);
          return;
        } catch {
          // Fall through to surface original error
        }
      }
      setFormError(getFriendlyAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      wide
      image={TEA_MIST_VERTICAL_IMAGE}
      imageAlt="Emerald stepped tea terraces and misty valley lake at dawn in Sreemangal, Sylhet"
      locationLabel="Explore Sylhet, Bangladesh · Sreemangal"
      heroTitle="Discover More. Travel Better."
      heroSubtitle="Join SylTour and make your next journey across Sylhet unforgettable."
      onNavigate={onNavigate}
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline-md text-headline-md text-primary font-semibold leading-tight">
              Create Your Account
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
              Start exploring the beauty of Sylhet today.
            </p>
          </div>
          <div className="flex items-center gap-1.5 lg:hidden shrink-0">
            <SylTourLogo variant="dark" size={26} />
          </div>
        </div>

        {registeredProfile ? (
          <div className="rounded-xl bg-primary-fixed/50 border border-primary/20 p-5 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">verified</span>
              </div>
              <div>
                <h3 className="font-headline-sm text-headline-sm text-primary font-semibold">
                  Registration Successful
                </h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                  Welcome to SylTour, <strong>{registeredProfile.name}</strong>. Your{' '}
                  <strong>
                    {registeredProfile.role === 'hotel_manager'
                      ? 'Hotel Manager'
                      : registeredProfile.role === 'tour_guide'
                      ? 'Tour Guide'
                      : 'Tourist'}
                  </strong>{' '}
                  account has been created.
                </p>
              </div>
            </div>

            {registeredProfile.approvalStatus === 'pending' && (
              <div className="rounded-lg bg-tertiary-fixed/50 px-3.5 py-2.5 font-body-sm text-body-sm text-on-tertiary-fixed">
                Partner accounts require administrator approval before management dashboard access is
                unlocked.
              </div>
            )}

            {registeredProfile.authProvider === 'password' ? (
              <button
                type="button"
                onClick={() => onNavigate('auth-verify')}
                className="w-full py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold cursor-pointer"
              >
                Continue to Email Verification
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="w-full py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold cursor-pointer"
              >
                Start Exploring Sylhet
              </button>
            )}
          </div>
        ) : (
          <>
            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-error-container/70 border border-error/25 px-3.5 py-2.5 flex items-start gap-2 text-on-error-container"
              >
                <span className="material-symbols-outlined text-[17px] text-error shrink-0 mt-0.5">
                  error
                </span>
                <p className="font-body-sm text-body-sm font-medium">{formError}</p>
              </div>
            )}

            <GoogleAuthButton
              compact
              loading={googleLoading}
              disabled={loading}
              label="Continue with Google"
              onClick={handleGoogleSignUp}
            />

            <div className="relative flex items-center gap-3">
              <div className="h-px flex-1 bg-outline-variant/50" />
              <span className="font-label-sm text-label-sm text-secondary uppercase tracking-wider">
                or register with email
              </span>
              <div className="h-px flex-1 bg-outline-variant/50" />
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
              {/* Row 1: Full Name + Phone Number side-by-side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block font-label-md text-label-md text-on-surface mb-1"
                  >
                    Full Name
                  </label>
                  <input
                    id="signup-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, fullName: true }))}
                    placeholder="Tariq Mahmud"
                    autoComplete="name"
                    aria-invalid={Boolean(nameError)}
                    className={`w-full bg-surface-container-low rounded-xl px-3.5 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-outline border transition-all focus:outline-none focus:bg-surface-container-lowest ${
                      nameError
                        ? 'border-error focus:ring-2 focus:ring-error/25'
                        : 'border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20'
                    }`}
                  />
                  {nameError && (
                    <p className="mt-1 font-body-sm text-body-sm text-error">{nameError}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="signup-phone"
                    className="block font-label-md text-label-md text-on-surface mb-1"
                  >
                    Phone Number
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      aria-label="Country dialing code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="bg-surface-container-low border border-outline-variant/50 rounded-xl px-2 py-2.5 font-label-md text-label-md text-on-surface tabular-nums focus:outline-none focus:border-primary cursor-pointer shrink-0"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      id="signup-phone"
                      type="tel"
                      value={phoneDigits}
                      onChange={(e) => setPhoneDigits(e.target.value)}
                      onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                      placeholder="1712-345678"
                      autoComplete="tel-national"
                      aria-invalid={Boolean(phoneError)}
                      className={`w-full min-w-0 bg-surface-container-low rounded-xl px-3 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-outline border tabular-nums transition-all focus:outline-none focus:bg-surface-container-lowest ${
                        phoneError
                          ? 'border-error focus:ring-2 focus:ring-error/25'
                          : 'border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20'
                      }`}
                    />
                  </div>
                  {phoneError && (
                    <p className="mt-1 font-body-sm text-body-sm text-error">{phoneError}</p>
                  )}
                </div>
              </div>

              {/* Row 2: Email Address */}
              <div>
                <label
                  htmlFor="signup-email"
                  className="block font-label-md text-label-md text-on-surface mb-1"
                >
                  Email Address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(emailError)}
                  className={`w-full bg-surface-container-low rounded-xl px-3.5 py-2.5 font-body-md text-body-md text-on-surface placeholder:text-outline border transition-all focus:outline-none focus:bg-surface-container-lowest ${
                    emailError
                      ? 'border-error focus:ring-2 focus:ring-error/25'
                      : 'border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20'
                  }`}
                />
                {emailError && (
                  <p className="mt-1 font-body-sm text-body-sm text-error">{emailError}</p>
                )}
              </div>

              {/* Row 3: Password + Confirm Password side-by-side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <PasswordField
                  compact
                  id="signup-password"
                  label="Password"
                  value={password}
                  onChange={(val) => {
                    setPassword(val);
                    if (!touched.password) setTouched((t) => ({ ...t, password: true }));
                  }}
                  placeholder="Create password"
                  autoComplete="new-password"
                  error={passwordError}
                />

                <PasswordField
                  compact
                  id="signup-confirm"
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={(val) => {
                    setConfirmPassword(val);
                    if (!touched.confirmPassword) {
                      setTouched((t) => ({ ...t, confirmPassword: true }));
                    }
                  }}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  error={confirmError}
                />
              </div>

              {/* Compact Password Strength Meter */}
              <PasswordStrengthMeter password={password} />

              {/* Compact 3-Column Account Type Cards */}
              <RoleSelectionCards
                selectedRole={selectedRole}
                onSelect={(role) => setSelectedRole(role)}
              />

              {/* Terms & Submit */}
              <label className="flex items-start gap-2 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-primary cursor-pointer shrink-0"
                />
                <span className="font-body-sm text-body-sm text-on-surface-variant leading-snug">
                  I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('terms')}
                    className="text-primary font-semibold hover:underline cursor-pointer"
                  >
                    Terms of Service
                  </button>{' '}
                  <span className="font-amp">&amp;</span>{' '}
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('privacy')}
                    className="text-primary font-semibold hover:underline cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full py-3 px-5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <span>Create Account</span>
                )}
              </button>
            </form>
          </>
        )}

        <p className="text-center font-body-sm text-body-sm text-on-surface-variant pt-2 border-t border-outline-variant/30">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigate('auth-login')}
            className="text-primary font-semibold hover:underline cursor-pointer"
          >
            Sign In
          </button>
        </p>
      </div>
    </AuthSplitLayout>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. FORGOT PASSWORD PAGE                                                    */
/* -------------------------------------------------------------------------- */
export const ForgotPasswordPage: React.FC<{ onNavigate: (page: PageRoute) => void }> = ({
  onNavigate,
}) => {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);

  const emailError =
    touched && !email.trim()
      ? 'Please enter your registered email address.'
      : touched && !EMAIL_REGEX.test(email.trim())
      ? 'Please enter a valid email address.'
      : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setError(null);

    if (!EMAIL_REGEX.test(email.trim())) {
      setError('Please enter a valid email address to receive your reset link.');
      return;
    }

    setLoading(true);
    try {
      await sendPasswordReset(email.trim());
      setSentEmail(email.trim());
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      image={JAFLONG_VERTICAL_IMAGE}
      imageAlt="Jaflong misty hillside and emerald river in Sylhet"
      locationLabel="Explore Sylhet, Bangladesh · Account Recovery"
      heroTitle="Return to Your Journey."
      heroSubtitle="We will help you securely reset your password and pick up right where you left off."
      onNavigate={onNavigate}
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2.5 lg:hidden">
          <SylTourLogo variant="dark" size={28} />
          <span className="font-headline-sm text-headline-sm text-primary font-bold">
            SylTour
          </span>
        </div>

        {sentEmail ? (
          <div className="flex flex-col items-center text-center gap-4 py-2">
            <div className="w-14 h-14 rounded-full bg-primary-fixed text-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[30px]">mark_email_read</span>
            </div>
            <div>
              <h2 className="font-headline-lg text-headline-lg text-primary font-semibold">
                Password Reset Email Sent
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant mt-2 leading-relaxed">
                We&apos;ve sent a secure password reset link to{' '}
                <strong className="text-on-surface">{sentEmail}</strong>. Open the link in your
                inbox to choose a new password.
              </p>
            </div>
            <div className="w-full bg-surface-container-low rounded-xl p-3.5 font-body-sm text-body-sm text-on-surface-variant">
              Didn&apos;t see it? Check your spam or promotions folder, or try sending again.
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-1">
              <button
                type="button"
                onClick={() => setSentEmail(null)}
                className="flex-1 py-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-primary font-label-md text-label-md font-semibold cursor-pointer"
              >
                Use Another Email
              </button>
              <button
                type="button"
                onClick={() => onNavigate('auth-login')}
                className="flex-1 py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-md text-label-md font-semibold cursor-pointer"
              >
                Back to Login
              </button>
            </div>
          </div>
        ) : (
          <>
            <div>
              <div className="w-11 h-11 rounded-xl bg-secondary-container text-primary flex items-center justify-center mb-4">
                <span className="material-symbols-outlined text-[24px]">lock_reset</span>
              </div>
              <h2 className="font-headline-lg text-headline-lg text-primary font-semibold">
                Forgot Your Password?
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant mt-1.5 leading-relaxed">
                Enter the email address associated with your SylTour account and we&apos;ll send
                you a link to reset your password.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-error-container/70 border border-error/25 px-4 py-3 flex items-start gap-2.5 text-on-error-container"
              >
                <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5">
                  error
                </span>
                <p className="font-body-sm text-body-sm font-medium">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block font-label-md text-label-md text-on-surface mb-1"
                >
                  Email Address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setTouched(true)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(emailError)}
                  className={`w-full bg-surface-container-low rounded-xl px-4 py-3 font-body-md text-body-md text-on-surface placeholder:text-outline border transition-all focus:outline-none focus:bg-surface-container-lowest ${
                    emailError
                      ? 'border-error focus:ring-2 focus:ring-error/25'
                      : 'border-outline-variant/50 focus:border-primary focus:ring-2 focus:ring-primary/20'
                  }`}
                />
                {emailError && (
                  <p className="mt-1 font-body-sm text-body-sm text-error">{emailError}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                    <span>Sending Reset Link...</span>
                  </>
                ) : (
                  <span>Send Reset Link</span>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-outline-variant/30 text-center">
              <button
                type="button"
                onClick={() => onNavigate('auth-login')}
                className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary font-semibold hover:underline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                <span>Back to Login</span>
              </button>
            </div>
          </>
        )}
      </div>
    </AuthSplitLayout>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. EMAIL VERIFICATION PAGE                                                 */
/* -------------------------------------------------------------------------- */
interface EmailVerificationPageProps extends AuthPageBaseProps {
  pendingEmail: string;
}

export const EmailVerificationPage: React.FC<EmailVerificationPageProps> = ({
  pendingEmail,
  onNavigate,
  onAuthenticated,
}) => {
  const [cooldown, setCooldown] = useState(45);
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async () => {
    if (cooldown > 0) return;
    setErrorMsg(null);
    setStatusNote(null);
    setResending(true);
    try {
      await resendVerificationEmail();
      setCooldown(60);
      setStatusNote(`A fresh verification link was sent to ${pendingEmail || 'your email'}.`);
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const handleCheckVerified = async () => {
    setErrorMsg(null);
    setStatusNote(null);
    setChecking(true);
    try {
      const result = await checkEmailVerified();
      if (result.verified && result.profile) {
        setVerifiedSuccess(true);
        onAuthenticated(result.profile);
      } else {
        setStatusNote(
          'Your email is not verified yet. Please click the verification link in your inbox, then tap Continue.'
        );
      }
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setChecking(false);
    }
  };

  const handleChangeEmail = async () => {
    try {
      await logoutUser();
    } catch {
      // Ignore signout errors when switching email
    }
    onNavigate('auth-signup');
  };

  return (
    <AuthSplitLayout
      image={TEA_MIST_VERTICAL_IMAGE}
      imageAlt="Sreemangal emerald tea slopes and morning mist in Sylhet"
      locationLabel="Explore Sylhet, Bangladesh · Verification"
      heroTitle="One Step Closer to Sylhet."
      heroSubtitle="Confirming your email protects your reservations, custom itineraries, and guide bookings."
      onNavigate={onNavigate}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-2.5 lg:hidden">
          <SylTourLogo variant="dark" size={28} />
          <span className="font-headline-sm text-headline-sm text-primary font-bold">
            SylTour
          </span>
        </div>

        <div className="flex flex-col items-center text-center gap-3 pt-1">
          <div className="w-16 h-16 rounded-2xl bg-primary-fixed text-primary flex items-center justify-center shadow-xs">
            <span className="material-symbols-outlined text-[34px]">
              {verifiedSuccess ? 'verified' : 'forward_to_inbox'}
            </span>
          </div>

          <h2 className="font-headline-lg text-headline-lg text-primary font-semibold">
            {verifiedSuccess ? 'Email Verified' : 'Verify Your Email'}
          </h2>

          <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            {verifiedSuccess ? (
              <>Your email has been confirmed. Your SylTour Explorer Passport is now active.</>
            ) : (
              <>
                We sent a verification link to{' '}
                <strong className="text-on-surface">
                  {pendingEmail || 'your email address'}
                </strong>
                . Open your inbox and click the link to activate your account.
              </>
            )}
          </p>
        </div>

        {statusNote && (
          <div className="rounded-xl bg-surface-container-low border border-outline-variant/40 px-4 py-3 font-body-sm text-body-sm text-on-surface-variant">
            {statusNote}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-error-container/70 border border-error/25 px-4 py-3 flex items-start gap-2.5 text-on-error-container"
          >
            <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5">
              error
            </span>
            <p className="font-body-sm text-body-sm font-medium">{errorMsg}</p>
          </div>
        )}

        {verifiedSuccess ? (
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-full py-3.5 px-5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold cursor-pointer"
          >
            Continue to SylTour
          </button>
        ) : (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleCheckVerified}
              disabled={checking}
              className="w-full py-3.5 px-5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-label-lg text-label-lg font-semibold shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {checking ? (
                <>
                  <span className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                  <span>Checking Verification...</span>
                </>
              ) : (
                <span>Continue</span>
              )}
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || resending}
              className="w-full py-3 px-4 rounded-xl bg-surface-container hover:bg-surface-container-high text-primary font-label-md text-label-md font-semibold transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
            >
              {resending
                ? 'Sending Link...'
                : cooldown > 0
                ? `Resend Verification Email (${cooldown}s)`
                : 'Resend Verification Email'}
            </button>

            <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
              <button
                type="button"
                onClick={handleChangeEmail}
                className="font-label-md text-label-md text-secondary hover:text-primary hover:underline cursor-pointer"
              >
                Change Email
              </button>
              <button
                type="button"
                onClick={() => onNavigate('auth-login')}
                className="font-label-md text-label-md text-primary font-semibold hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          </div>
        )}
      </div>
    </AuthSplitLayout>
  );
};
