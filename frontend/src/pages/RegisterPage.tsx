import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAvailabilityCheck } from '../hooks/useAvailabilityCheck';
import { registerDataSchema } from '../schemas/apiSchemas';
import authService from '../services/authService';
import { useAuthStore } from '../store/useAuthStore';
import { AuthLayout } from '../components/auth/AuthLayout';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, loading, error, clearError, setError } = useAuthStore();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const emailCheck = useAvailabilityCheck({
    validate: (val) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) ? null : 'Please enter a valid email address.'),
    checkRemote: (val) => authService.checkEmailAvailability(val.toLowerCase()),
    takenMessage: 'An account with this email already exists.',
    errorMessage: 'Could not verify email right now.',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validated = registerDataSchema.safeParse({ name, email, password });
    if (!validated.success) {
      setError(validated.error.issues[0]?.message ?? 'Please enter valid registration details');
      return;
    }

    if (!(await emailCheck.flushCheck(email))) {
      return;
    }

    try {
      await register(validated.data);
      toast.success('Account created');
      navigate('/', { replace: true });
    } catch {
      // error is stored in Zustand state
    }
  };

  const emailTrailingSlot = emailCheck.checking ? (
    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#767268]" />
  ) : emailCheck.error ? (
    <AlertCircle className="h-3.5 w-3.5 text-[#C5283D]" />
  ) : emailCheck.available && email.trim().length > 0 ? (
    <Check className="h-3.5 w-3.5 text-[#0F6D51]" />
  ) : null;

  return (
    <AuthLayout>
      <div className="surface-paper rounded-[6px] p-6 md:p-7">
        <div>
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#0F6D51]">
            New Workspace
          </span>
          <h1 className="font-editorial mt-1 text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#151614]">
            Create your account
          </h1>
          <p className="mt-1 text-xs text-[#767268]">
            Already registered?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#151614] underline decoration-[#C4BEB2] underline-offset-4 hover:text-[#0F6D51] hover:decoration-[#0F6D51]"
            >
              Sign in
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
            <label htmlFor="reg-name" className="mb-1.5 block text-xs font-semibold text-[#151614]">
              Full name
            </label>
            <Input
              id="reg-name"
              value={name}
              onChange={(e) => {
                if (error) clearError();
                setName(e.target.value);
              }}
              placeholder="Jane Doe"
              required
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-[#151614]">
              Email
            </label>
            <Input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => {
                if (error) clearError();
                setEmail(e.target.value);
                if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.target.value.trim())) {
                  emailCheck.scheduleCheck(e.target.value);
                } else {
                  emailCheck.reset();
                }
              }}
              onBlur={() => {
                if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
                  void emailCheck.flushCheck(email);
                }
              }}
              placeholder="you@company.com"
              error={Boolean(emailCheck.error)}
              trailingSlot={emailTrailingSlot}
              required
            />
            {emailCheck.error && <p className="mt-1 text-[11px] text-[#C5283D]">{emailCheck.error}</p>}
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-[#151614]">
              Password
            </label>
            <Input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                if (error) clearError();
                setPassword(e.target.value);
              }}
              placeholder="At least 6 characters"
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
            Create account
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </form>
      </div>
    </AuthLayout>
  );
}
