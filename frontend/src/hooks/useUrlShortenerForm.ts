import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import urlService from '../services/urlService';
import { urlDataSchema } from '../schemas/apiSchemas';
import { useAvailabilityCheck } from './useAvailabilityCheck';
import type { ExpirationPresetId } from '../components/ui/ExpirationPicker';

const DRAFT_STORAGE_KEY = 'snipr_draft_link';

interface CreatedLinkResult {
  shortId: string;
  shortUrl: string;
  originalUrl: string;
}

interface DraftLink {
  url: string;
  customAlias: string;
  expiresAtIso: string | null;
  expiresPreset: ExpirationPresetId;
}

export const saveDraftLink = (draft: DraftLink) => {
  try {
    sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
};

const consumeDraftLink = (): DraftLink | null => {
  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    return JSON.parse(raw) as DraftLink;
  } catch {
    return null;
  }
};

export const useUrlShortenerForm = (options?: { onUrlCreated?: (result: CreatedLinkResult) => void }) => {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState('');
  const [customAlias, setCustomAlias] = useState('');
  const [expiresAtIso, setExpiresAtIso] = useState<string | null>(null);
  const [expiresPreset, setExpiresPreset] = useState<ExpirationPresetId>('never');
  const [createdLink, setCreatedLink] = useState<CreatedLinkResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const aliasCheck = useAvailabilityCheck({
    validate: (alias) =>
      /^[A-Za-z0-9-]{2,50}$/.test(alias) ? null : 'Use 2-50 letters, numbers, or hyphens only.',
    checkRemote: (alias) => urlService.checkAliasAvailability(alias),
    takenMessage: 'This custom alias is already in use.',
    errorMessage: 'Could not verify alias right now. Please try again.',
  });

  useEffect(() => {
    const draft = consumeDraftLink();
    if (!draft) return;
    setUrl(draft.url || '');
    setCustomAlias(draft.customAlias || '');
    setExpiresAtIso(draft.expiresAtIso ?? null);
    setExpiresPreset(draft.expiresPreset || 'never');
    if (draft.customAlias?.trim()) {
      void aliasCheck.flushCheck(draft.customAlias);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitUrl = async (): Promise<CreatedLinkResult | null> => {
    setError('');
    setCreatedLink(null);

    let expiresAtSeconds = 0;
    if (expiresAtIso) {
      const targetMs = new Date(expiresAtIso).getTime();
      if (Number.isNaN(targetMs) || targetMs <= Date.now()) {
        setError('Please choose a future expiration date and time');
        return null;
      }
      expiresAtSeconds = Math.ceil((targetMs - Date.now()) / 1000);
    }

    const trimmedAlias = customAlias.trim();
    const validatedData = urlDataSchema.safeParse({
      originalUrl: url,
      expiresAt: expiresAtSeconds,
      ...(trimmedAlias ? { customAlias: trimmedAlias } : {}),
    });

    if (!validatedData.success) {
      setError(validatedData.error.issues[0]?.message ?? 'Please enter valid URL details');
      return null;
    }

    if (!(await aliasCheck.flushCheck(trimmedAlias))) {
      return null;
    }

    setLoading(true);
    try {
      const data = await urlService.createUrl(validatedData.data);
      const result: CreatedLinkResult = {
        shortId: data.shortId,
        shortUrl: urlService.getShortUrl(data.shortId),
        originalUrl: validatedData.data.originalUrl,
      };
      setCreatedLink(result);

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-urls'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);

      setUrl('');
      setCustomAlias('');
      aliasCheck.reset();
      setExpiresAtIso(null);
      setExpiresPreset('never');
      options?.onUrlCreated?.(result);
      return result;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create short URL');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return {
    url,
    setUrl,
    customAlias,
    setCustomAlias: (value: string) => {
      setCustomAlias(value);
      aliasCheck.scheduleCheck(value);
    },
    onCustomAliasBlur: () => void aliasCheck.flushCheck(customAlias),
    customAliasError: aliasCheck.error,
    customAliasChecking: aliasCheck.checking,
    customAliasAvailable: aliasCheck.available,
    expiresAtIso,
    expiresPreset,
    setExpiration: (nextIso: string | null, nextPreset: ExpirationPresetId) => {
      setExpiresAtIso(nextIso);
      setExpiresPreset(nextPreset);
    },
    createdLink,
    loading,
    error,
    submitUrl,
  };
};
