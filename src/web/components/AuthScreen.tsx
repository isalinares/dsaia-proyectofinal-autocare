import { useState, type FormEvent } from 'react';
import {
  Activity,
  AlertCircle,
  Car,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiClient, ApiClientError } from '../api/client.ts';
import type { User } from '../types.ts';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiClient.auth.login(email.trim(), password);
        onAuthenticated(res.user);
      } else {
        if (fullName.trim().length < 2) {
          setError('Ingresa tu nombre completo (mínimo 2 caracteres).');
          setLoading(false);
          return;
        }
        if (password.length < 8) {
          setError('La contraseña debe tener al menos 8 caracteres.');
          setLoading(false);
          return;
        }
        const res = await apiClient.auth.register({
          email: email.trim(),
          full_name: fullName.trim(),
          password,
        });
        onAuthenticated(res.user);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('No fue posible conectar con el servidor de AutoCare.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setMode('login');
    setEmail('isabella@autocare.local');
    setPassword('AutoCare2026!');
    setError(null);
    setLoading(true);
    try {
      const res = await apiClient.auth.login('isabella@autocare.local', 'AutoCare2026!');
      onAuthenticated(res.user);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Error al iniciar sesión con la cuenta Demo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-slate-100 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold tracking-wide">
            <Sparkles className="w-4 h-4" />
            <span>Mantenimiento Vehicular Preventivo · PWA</span>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/25">
                <Car className="w-7 h-7 text-slate-950" />
              </div>
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                  AutoCare Preventivo
                </h1>
                <p className="text-sm text-slate-400">
                  Control inteligente por kilometraje, fechas y costos reales
                </p>
              </div>
            </div>
            <p className="text-slate-300 text-base leading-relaxed pt-2">
              Deja atrás el mantenimiento reactivo. Actualiza tu odómetro en un clic, visualiza
              tu semáforo preventivo y toma mejores decisiones financieras con reportes PDF/CSV y
              asistente IA protegido.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <Activity className="w-5 h-5 text-emerald-400 mb-2" />
              <p className="text-xs font-semibold text-white">Semáforo Dinámico</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Proyección real según tu promedio diario de km/día.
              </p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <CheckCircle2 className="w-5 h-5 text-cyan-400 mb-2" />
              <p className="text-xs font-semibold text-white">Cero Fricción</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Odómetro en 1 clic, calendario .ics y alertas sin duplicados.
              </p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-3.5">
              <ShieldCheck className="w-5 h-5 text-amber-400 mb-2" />
              <p className="text-xs font-semibold text-white">Seguridad por Diseño</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Argon2id, CSRF y defensa anti-Prompt-Injection.
              </p>
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-6">
          <div className="bg-white text-slate-900 rounded-2xl shadow-2xl shadow-black/40 border border-slate-200 p-6 sm:p-8">
            <div className="flex rounded-xl bg-slate-100 p-1 mb-6">
              <button
                type="button"
                data-testid="tab-login"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                data-testid="tab-register"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Crear cuenta
              </button>
            </div>

            {error && (
              <div
                role="alert"
                data-testid="auth-error"
                className="mb-4 flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-3 text-sm text-rose-800"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Nombre completo
                  </label>
                  <input
                    id="auth-fullname"
                    data-testid="register-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ej. Carlos Mendoza"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
                  data-testid={mode === 'login' ? 'login-email' : 'register-email'}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="isabella@autocare.local"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Contraseña {mode === 'register' && '(mín. 8 caracteres)'}
                </label>
                <input
                  id="auth-password"
                  data-testid={mode === 'login' ? 'login-password' : 'register-password'}
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                data-testid={mode === 'login' ? 'login-submit' : 'register-submit'}
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm transition shadow-sm cursor-pointer"
              >
                {loading
                  ? 'Procesando...'
                  : mode === 'login'
                    ? 'Iniciar sesión'
                    : 'Crear cuenta y comenzar'}
              </button>
            </form>

            <div className="mt-5 pt-5 border-t border-slate-200 space-y-3">
              <div className="text-center text-xs text-slate-500">
                ¿Presentación en vivo o evaluación rápida?
              </div>
              <button
                type="button"
                disabled={loading}
                data-testid="demo-login-btn"
                onClick={handleDemoLogin}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm shadow-md shadow-emerald-600/20 transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Entrar con cuenta Demo (Isabella)</span>
              </button>
              <p className="text-[11px] text-center text-slate-400">
                Credenciales demo: <span className="font-mono">isabella@autocare.local</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
