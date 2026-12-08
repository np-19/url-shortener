import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import urlService from '../../services/urlService';
import { Button } from '../ui/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/Dialog';

export interface DeleteLinkTarget {
  shortId: string;
  originalUrl: string;
  clicks: number;
}

interface DeleteLinkDialogProps {
  target: DeleteLinkTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: (shortId: string) => void;
}

export function DeleteLinkDialog({
  target,
  open,
  onOpenChange,
  onDeleted,
}: DeleteLinkDialogProps) {
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    if (!target) return;
    setError('');
    setDeleting(true);
    try {
      await urlService.deleteUrl(target.shortId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-urls'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);
      toast.success(`Deleted /${target.shortId}`);
      onOpenChange(false);
      onDeleted?.(target.shortId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete link');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!deleting) {
          setError('');
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#9E1C2E]">
            <AlertTriangle className="h-4 w-4 text-[#C5283D]" />
            Delete link?
          </DialogTitle>
          <DialogDescription>
            This immediately disables redirects for this short URL. The slug remains reserved so
            nobody else can hijack existing QR codes or shared links.
          </DialogDescription>
        </DialogHeader>

        {target && (
          <div className="space-y-3">
            <div className="rounded-[5px] border border-[#EAE5DC] bg-[#F3F0E9]/60 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#151614] truncate">
                  /{target.shortId}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#767268] shrink-0">
                  {target.clicks.toLocaleString()} {target.clicks === 1 ? 'click' : 'clicks'}
                </span>
              </div>
              <p className="truncate text-xs text-[#767268]">{target.originalUrl}</p>
            </div>

            {target.clicks > 0 && (
              <p className="text-xs text-[#767268]">
                Anyone visiting this link after deletion will see a not-found page. Historical
                aggregate traffic in your overview analytics will remain intact.
              </p>
            )}

            {error && (
              <div className="rounded-[5px] border border-[#C5283D]/30 bg-[#FCECEF] px-3 py-2 text-xs text-[#9E1C2E]">
                {error}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={deleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            loading={deleting}
            onClick={() => void handleDelete()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete link
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
