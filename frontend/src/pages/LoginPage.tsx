import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { loginDataSchema } from '../schemas/apiSchemas';
import { useAuthStore } from '../store/useAuthStore';
import { AuthLayout } from '../components/auth/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, loading, error, clearError, setError } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validated = loginDataSchema.safeParse({ email, password });
    if (!validated.success) {
      setError(validated.error.issues[0]?.message ?? 'Please enter valid credentials');
      return;
    }

    try {
      await login(validated.data);
      toast.success('Signed in');
      navigate(redirectTo, { replace: true });
    } catch {
      // error is stored in Zustand state
    }
  };

  return (
    <AuthLayout>
      <div className="surface-paper rounded-[6px] p-6 md:p-7">
        <div>
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#0F6D51]">
            Workspace Access
          </span>
          <h1 className="font-editorial mt-1 text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#151614]">
            Sign in to Snipr
          </h1>
          <p className="mt-1 text-xs text-[#767268]">
            New to Snipr?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#151614] underline decoration-[#C4BEB2] underline-offset-4 hover:text-[#0F6D51] hover:decoration-[#0F6D51]"
            >
              Create an account
            </Link>
          </p>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-[5px] border border-[#C5283D]/30 bg-[#FCECEF] px-3 py-2 text-xs text-[#9E1C2E]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1.5 block text-xs font-semibold text-[#151614]">
              Email
            </label>
            <Input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => {
                if (error) clearError();
                setEmail(e.target.value);
              }}
              placeholder="you@company.com"
              required
            />
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-[#151614]">
              Password
            </label>
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                if (error) clearError();
                setPassword(e.target.value);
              }}
              placeholder="••••••••"
              trailingSlot={
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-[#767268] hover:text-[#151614] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              }
              required
            />
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
            Sign in
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
