import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link2, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import urlService, { type UpdateUrlData, type UrlItem } from '../../services/urlService';
import { isNeverExpires } from '../../utils/url';
import { Button } from '../ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/Dialog';
import { ExpirationPicker, type ExpirationPresetId } from '../ui/ExpirationPicker';
import { Input } from '../ui/Input';

export interface EditLinkTarget {
  shortId: string;
  originalUrl: string;
  expiresAt: string;
}

interface EditLinkDialogProps {
  target: EditLinkTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (updated: UrlItem) => void;
}

function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function EditLinkForm({
  target,
  onClose,
  onSaved,
}: {
  target: EditLinkTarget;
  onClose: () => void;
  onSaved?: (updated: UrlItem) => void;
}) {
  const queryClient = useQueryClient();
  const initialNever = isNeverExpires(target.expiresAt);
  const [originalUrl, setOriginalUrl] = useState(target.originalUrl);
  const [expirationIso, setExpirationIso] = useState<string | null>(
    initialNever ? null : target.expiresAt
  );
  const [expirationPreset, setExpirationPreset] = useState<ExpirationPresetId>(
    initialNever ? 'never' : 'custom'
  );
  const [expirationTouched, setExpirationTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedUrl = normalizeUrlInput(originalUrl);
    if (!normalizedUrl) {
      setError('Destination URL is required.');
      return;
    }

    try {
      const parsed = new URL(normalizedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('Only http:// and https:// URLs are allowed.');
        return;
      }
    } catch {
      setError('Please enter a valid destination URL.');
      return;
    }

    const payload: UpdateUrlData = {};
    if (normalizedUrl !== target.originalUrl) {
      payload.originalUrl = normalizedUrl;
    }

    if (expirationTouched) {
      if (expirationPreset === 'never' || !expirationIso) {
        payload.expiresAt = 0;
      } else {
        const diffSec = Math.ceil((new Date(expirationIso).getTime() - Date.now()) / 1000);
        if (diffSec <= 0) {
          setError('Expiration time must be in the future.');
          return;
        }
        payload.expiresAt = diffSec;
      }
    }

    if (payload.originalUrl === undefined && payload.expiresAt === undefined) {
      onClose();
      return;
    }

    setSaving(true);
    try {
      const { url } = await urlService.updateUrl(target.shortId, payload);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-urls'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);
      toast.success(`Updated /${target.shortId}`);
      onSaved?.(url);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to update link';
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-[5px] border border-[#EAE5DC] bg-[#F3F0E9]/60 px-3 py-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#767268]">
          Short slug (immutable)
        </span>
        <span className="font-mono text-xs font-semibold text-[#151614] truncate">
          /{target.shortId}
        </span>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="edit-destination-url"
          className="block font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]"
        >
          Destination URL
        </label>
        <Input
          id="edit-destination-url"
          type="text"
          value={originalUrl}
          onChange={(e) => setOriginalUrl(e.target.value)}
          placeholder="https://example.com/updated-path"
          leadingIcon={<Link2 className="h-3.5 w-3.5" />}
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <span className="block font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
          Expiration
        </span>
        <ExpirationPicker
          value={expirationIso}
          preset={expirationPreset}
          onChange={(nextIso, nextPreset) => {
            setExpirationIso(nextIso);
            setExpirationPreset(nextPreset);
            setExpirationTouched(true);
          }}
        />
      </div>

      {error && (
        <div className="rounded-[5px] border border-[#C5283D]/30 bg-[#FCECEF] px-3 py-2 text-xs text-[#9E1C2E]">
          {error}
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" loading={saving}>
          <Pencil className="h-3.5 w-3.5" />
          Save changes
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditLinkDialog({ target, open, onOpenChange, onSaved }: EditLinkDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit link</DialogTitle>
          <DialogDescription>
            Update where this short link redirects or adjust its expiration. Existing QR codes and
            analytics history stay attached to this slug.
          </DialogDescription>
        </DialogHeader>

        {target && (
          <EditLinkForm
            key={`${target.shortId}:${target.originalUrl}:${target.expiresAt}`}
            target={target}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
