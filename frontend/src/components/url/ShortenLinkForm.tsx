import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  QrCode,
} from 'lucide-react';
import { toast } from 'sonner';
import constants from '../../configs/constants';
import { saveDraftLink, useUrlShortenerForm } from '../../hooks/useUrlShortenerForm';
import { useAuthStore } from '../../store/useAuthStore';
import { copyTextWithToast } from '../../utils/clipboard';
import { extractUrlParts } from '../../utils/url';
import { Button } from '../ui/Button';
import { ExpirationPicker } from '../ui/ExpirationPicker';
import { Input } from '../ui/Input';
import { QrCodeDialog } from '../ui/QrCodeDialog';
import { cn } from '../ui/cn';

interface ShortenLinkFormProps {
  onCreated?: (result: { shortId: string; shortUrl: string; originalUrl: string }) => void;
  compact?: boolean;
  inputId?: string;
}

export function ShortenLinkForm({
  onCreated,
  compact = false,
  inputId = 'destination-url',
}: ShortenLinkFormProps) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const {
    url,
    setUrl,
    customAlias,
    setCustomAlias,
    onCustomAliasBlur,
    customAliasError,
    customAliasChecking,
    customAliasAvailable,
    expiresAtIso,
    expiresPreset,
    setExpiration,
    createdLink,
    loading,
    error,
    submitUrl,
  } = useUrlShortenerForm({
    onUrlCreated: (result) => {
      toast.success('Short link minted');
      onCreated?.(result);
    },
  });

  const hostPrefix = useMemo(() => {
    try {
      return `${new URL(constants.backendUrl).host}/`;
    } catch {
      return 'snipr.io/';
    }
  }, []);

  const parsedTarget = useMemo(() => {
    const trimmed = url.trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return extractUrlParts(trimmed);
    } catch {
      return null;
    }
  }, [url]);

  const handleSubmit = async (e?: React.FormEvent<HTMLFormElement>) => {
    e?.preventDefault();

    if (!isAuthenticated) {
      saveDraftLink({ url, customAlias, expiresAtIso, expiresPreset });
      toast.info('Sign in to mint and track your link');
      navigate('/login', { state: { from: '/' } });
      return;
    }

    await submitUrl();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleCopyReceipt = async () => {
    if (!createdLink) return;
    const ok = await copyTextWithToast(createdLink.shortUrl);
    if (ok) {
      setCopiedReceipt(true);
      window.setTimeout(() => setCopiedReceipt(false), 1800);
    }
  };

  const aliasTrailingSlot = customAliasChecking ? (
    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#767268]" />
  ) : customAliasError ? (
    <AlertCircle className="h-3.5 w-3.5 text-[#C5283D]" />
  ) : customAliasAvailable && customAlias.trim().length > 0 ? (
    <Check className="h-3.5 w-3.5 text-[#0F6D51]" />
  ) : null;

  return (
    <div>
      <form onSubmit={handleSubmit} onKeyDown={handleKeyDown} className="space-y-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor={inputId} className="block text-xs font-semibold text-[#151614]">
              Destination URL
            </label>
            {parsedTarget && (
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#0F6D51]/20 bg-[#E5F1EC] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#0B563F]">
                <Globe className="h-2.5 w-2.5" />
                {parsedTarget.host}
              </span>
            )}
          </div>
          <Input
            id={inputId}
            type="url"
            size={compact ? 'md' : 'lg'}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/campaigns/q4-launch?utm_source=press"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label
              htmlFor={`${inputId}-alias`}
              className="mb-1.5 block text-xs font-semibold text-[#151614]"
            >
              Custom alias <span className="font-normal text-[#767268]">(optional)</span>
            </label>
            <Input
              id={`${inputId}-alias`}
              prefix={hostPrefix}
              value={customAlias}
              onChange={(e) => setCustomAlias(e.target.value)}
              onBlur={onCustomAliasBlur}
              placeholder="launch-2026"
              mono
              error={Boolean(customAliasError)}
              trailingSlot={aliasTrailingSlot}
            />
            {customAliasError && (
              <p className="mt-1 text-[11px] text-[#C5283D]">{customAliasError}</p>
            )}
            {!customAliasError && customAliasAvailable && customAlias.trim().length > 0 && (
              <p className="mt-1 text-[11px] text-[#0F6D51]">Slug is available</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#151614]">
              Expiration TTL
            </label>
            <ExpirationPicker value={expiresAtIso} preset={expiresPreset} onChange={setExpiration} />
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-[5px] border border-[#C5283D]/30 bg-[#FCECEF] px-3 py-2 text-xs text-[#9E1C2E]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div
          className={cn(
            'flex flex-col-reverse gap-3 border-t border-[#EAE5DC] pt-3.5 sm:flex-row sm:items-center sm:justify-between'
          )}
        >
          <div className="flex items-center gap-2 text-xs text-[#767268]">
            <span>
              {isAuthenticated
                ? 'Press ⌘↵ to mint immediately'
                : 'Sign in required to save and track links.'}
            </span>
          </div>
          <Button type="submit" variant="primary" size={compact ? 'md' : 'lg'} loading={loading}>
            {isAuthenticated ? 'Shorten link' : 'Continue to sign in'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </form>

      {createdLink && (
        <div className="snipr-enter surface-obsidian mt-4 rounded-[6px] p-4 shadow-[0_10px_28px_rgba(21,22,20,0.16)]">
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#10B981]">
                  Live Link Receipt
                </span>
              </div>
              <a
                href={createdLink.shortUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 block truncate font-mono text-sm font-medium text-[#FDFCF9] transition-colors hover:text-[#10B981]"
              >
                {createdLink.shortUrl}
              </a>
              <p className="mt-0.5 truncate text-xs text-[#A8A399]">{createdLink.originalUrl}</p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <Button variant="accent" size="sm" onClick={() => void handleCopyReceipt()}>
                {copiedReceipt ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedReceipt ? 'Copied' : 'Copy'}
              </Button>
              <Button variant="obsidian" size="sm" onClick={() => setQrOpen(true)}>
                <QrCode className="h-3.5 w-3.5" />
                QR
              </Button>
              <Button
                variant="obsidian"
                size="sm"
                onClick={() => window.open(createdLink.shortUrl, '_blank', 'noopener,noreferrer')}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open
              </Button>
              <Button
                variant="obsidian"
                size="sm"
                onClick={() => navigate(`/analytics/${encodeURIComponent(createdLink.shortId)}`)}
              >
                Analytics
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <QrCodeDialog target={createdLink} open={qrOpen} onOpenChange={setQrOpen} />
    </div>
  );
}
