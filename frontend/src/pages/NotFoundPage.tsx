import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock, Link2Off, List } from 'lucide-react';
import constants from '../configs/constants';
import { useAuthStore } from '../store/useAuthStore';
import { Button } from '../components/ui/Button';

export default function NotFoundPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAuthStore();

  const slug = searchParams.get('slug')?.trim() || '';
  const reason = searchParams.get('reason')?.trim().toLowerCase() || '';

  const hostLabel = useMemo(() => {
    try {
      return new URL(constants.backendUrl).host;
    } catch {
      return 'snipr.live';
    }
  }, []);

  const isExpired = reason === 'expired';
  const isBrokenLink = Boolean(slug);

  const eyebrow = isExpired
    ? '404 · Link Expired'
    : isBrokenLink
      ? '404 · Link Not Found'
      : '404 · Page Not Found';

  const heading = isExpired
    ? 'This link has expired.'
    : isBrokenLink
      ? 'Short link not found.'
      : 'Page not found.';

  const description = isExpired
    ? 'The owner set an expiration time on this short link, and it is no longer active.'
    : isBrokenLink
      ? 'This short link does not exist, was removed by its owner, or has expired.'
      : 'The page you are looking for does not exist or may have moved.';

  return (
    <div className="mx-auto w-full max-w-[520px] py-14">
      <div className="surface-paper rounded-[6px] p-7 md:p-8">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#C7501E]">
          {isExpired ? <Clock className="h-3.5 w-3.5" /> : <Link2Off className="h-3.5 w-3.5" />}
          <span>{eyebrow}</span>
        </div>

        <h1 className="font-editorial mt-2 text-[36px] font-medium leading-[1.1] tracking-[-0.02em] text-[#151614] md:text-[42px]">
          {heading}
        </h1>

        {isBrokenLink && (
          <div className="mt-4 border-l-2 border-[#C7501E] bg-[#F3F0E9] px-3.5 py-2.5 font-mono text-xs text-[#151614]">
            <span className="text-[#767268]">{hostLabel}/</span>
            <span className="font-semibold break-all">{slug}</span>
          </div>
        )}

        <p className="mt-3.5 text-sm leading-relaxed text-[#767268]">{description}</p>

        <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-[#EAE5DC] pt-5">
          <Button variant="primary" size="md" onClick={() => navigate('/')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            {isAuthenticated ? 'Back to Shortener' : 'Shorten a link'}
          </Button>

          {isAuthenticated ? (
            <Button variant="secondary" size="md" onClick={() => navigate('/my-urls')}>
              <List className="h-3.5 w-3.5" />
              Links Ledger
            </Button>
          ) : (
            <Button variant="secondary" size="md" onClick={() => navigate('/register')}>
              Create free account
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
