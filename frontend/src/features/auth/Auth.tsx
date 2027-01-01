import { useT, Language } from '../../config/language'
import { brand } from '../../config/brand'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Eye, EyeOff, LoaderCircle, Play } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import Brand from '../../components/common/Brand'
import { Select } from '../../components/ui/Controls'
import { roles, type Role, type Session } from '../../types/domain'
import { demoAllowed, request } from '../../services/api/http'
import { startDemo } from '../../services/adapters/session'
import './auth.css'
export default function Auth() {
  const t = useT()

  const { pathname, search } = useLocation(),
    navigate = useNavigate(),
    client = useQueryClient()
  const login = pathname === '/login',
    forgot = pathname === '/forgot-password',
    reset = !login && !forgot
  const [show, toggle] = useState(false),
    [role, pick] = useState<Role>('Administrator'),
    [done, success] = useState(false)
  const schema = z.object({
    email: reset ? z.string().optional() : z.email('Enter a valid email address.'),
    password: forgot
      ? z.string().optional()
      : z.string().min(reset ? 12 : 1, reset ? 'Use at least 12 characters.' : 'Enter your password.'),
    otp: z.string().optional(),
    remember: z.boolean().optional(),
  })
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) })
  function enter(session: Session) {
    client.clear()
    client.setQueryData(['session'], session)
    navigate('/dashboard', { replace: true })
  }
  const submit = handleSubmit(async (fields) => {
    try {
      if (login) {
        const s = await request<Session>('auth/login', 'POST', fields)
        sessionStorage.removeItem('sentinel-session')
        enter({ ...s, demo: false })
        return
      }
      const token = new URLSearchParams(search).get('token')
      if (reset && !token) throw Error('Open the reset link from your email.')
      await request(
        'auth' + pathname,
        'POST',
        forgot ? { email: fields.email } : { password: fields.password, token },
      )
      success(true)
    } catch (e) {
      setError('root', { message: (e as Error).message })
    }
  })
  const Icon = show ? EyeOff : Eye
  return (
    <main id="main" className="auth">
      <aside>
        <Brand />
        <div>
          <div className="eyebrow">
            {brand.projectId} / {brand.name}
          </div>
          <h2>{t(brand.tagline)}</h2>
        </div>
      </aside>
      <div className="auth-form">
        <Brand />
        <Language />
        <div className="auth-kicker micro">
          {brand.name} / {t('Secure access')}
        </div>
        <h1>
          {t(login ? 'Authorized Personnel Access' : forgot ? 'Forgot password?' : 'Reset password')}
        </h1>
        <p className="muted">
          {done
            ? forgot
              ? t('If your account exists, a link is on its way.')
              : t('Password updated.')
            : login
              ? t('Access your strongroom monitoring workspace.')
              : forgot
                ? t('Enter your account email to request a reset link.')
                : t('Choose a new password for your account.')}
        </p>
        {!done && (
          <form onSubmit={submit} className="stack mt-7" noValidate>
            {!reset && (
              <label className="field">
                {t('Email address')}
                <input
                  type="email"
                  autoComplete="username"
                  placeholder="name@organization.org"
                  {...register('email')}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                />
                {errors.email && (
                  <span role="alert" id="email-error">
                    {t(errors.email.message || '')}
                  </span>
                )}
              </label>
            )}
            {!forgot && (
              <div className="field">
                <label htmlFor="access-password">{t('Password')}</label>
                <div className="password">
                  <input
                    id="access-password"
                    type={show ? 'text' : 'password'}
                    autoComplete={login ? 'current-password' : 'new-password'}
                    {...register('password')}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                  />
                  <button
                    type="button"
                    aria-label={t(show ? 'Hide password' : 'Show password')}
                    onClick={() => toggle(!show)}
                  >
                    <Icon size={18} />
                  </button>
                </div>
                {errors.password && (
                  <span role="alert" id="password-error">
                    {t(errors.password.message || '')}
                  </span>
                )}
              </div>
            )}
            {login && (
              <details>
                <summary>{t('Two-factor authentication')}</summary>
                <label className="field">
                  {t('Authenticator code')}
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    {...register('otp')}
                  />
                </label>
              </details>
            )}
            {login && (
              <div className="row between text-sm">
                <label>
                  <input type="checkbox" {...register('remember')} />
                  {t('Remember me')}
                </label>
                <Link className="link" to="/forgot-password">
                  {t('Forgot password?')}
                </Link>
              </div>
            )}
            {errors.root && <p role="alert">{t(errors.root.message || '')}</p>}
            <button disabled={isSubmitting} className="btn primary">
              {t(login ? 'Sign in' : forgot ? 'Send reset link' : 'Update password')}
              {isSubmitting ? <LoaderCircle className="animate-spin" /> : <ArrowRight size={17} />}
            </button>
          </form>
        )}
        {login && demoAllowed && (
          <div className="stack mt-8 border-t demo-access pt-6">
            <p className="micro">{t('Demo access · Simulated data')}</p>
            <Select label="Demo role" value={role} items={roles} set={(x) => pick(x as Role)} />
            <button className="btn" disabled={isSubmitting} onClick={() => enter(startDemo(role))}>
              <Play size={16} />
              {t('Launch Demo')}
            </button>
          </div>
        )}
        {!login && (
          <Link className="link block mt-6" to="/login">
            {t('Back to sign in')}
          </Link>
        )}
      </div>
    </main>
  )
}
