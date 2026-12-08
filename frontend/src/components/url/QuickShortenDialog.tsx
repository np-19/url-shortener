import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/Dialog';
import { ShortenLinkForm } from './ShortenLinkForm';

export function QuickShortenDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>New short link</DialogTitle>
          <DialogDescription>
            Mint a shortened route with optional custom alias and precision TTL.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4">
          <ShortenLinkForm compact inputId="quick-destination-url" />
        </div>
      </DialogContent>
    </Dialog>
  );
}
