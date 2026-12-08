import { useNavigate } from 'react-router-dom';
import { ArrowLeft, List } from 'lucide-react';
import { Button } from '../components/ui/Button';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto w-full max-w-[460px] py-14">
      <div className="surface-paper rounded-[6px] p-7">
        <div className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[#C7501E]">
          HTTP 404
        </div>
        <h1 className="font-editorial mt-1.5 text-[42px] font-medium leading-none tracking-[-0.02em] text-[#151614]">
          Route not found
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#767268]">
          The page or short link you requested does not exist, was removed, or has passed its
          expiration TTL.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <Button variant="primary" size="md" onClick={() => navigate('/')}>
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Shortener
          </Button>
          <Button variant="secondary" size="md" onClick={() => navigate('/my-urls')}>
            <List className="h-3.5 w-3.5" />
            Links Ledger
          </Button>
        </div>
      </div>
    </div>
  );
}
