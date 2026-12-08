import constants from '../../configs/constants';
import { useAuthStore } from '../../store/useAuthStore';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '../ui/Dialog';

const SHORTCUTS = [
  { keys: ['⌘', 'K'], label: 'Open command palette' },
  { keys: ['N'], label: 'New short link (when signed in)' },
  { keys: ['/'], label: 'Focus search in Links ledger' },
  { keys: ['J', 'K'], label: 'Move selection in Links ledger' },
  { keys: ['C'], label: 'Copy selected link' },
  { keys: ['Q'], label: 'Open QR Studio for selected link' },
  { keys: ['↵'], label: 'Inspect analytics for selected link' },
  { keys: ['⌘', '↵'], label: 'Submit shorten form' },
];

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { user } = useAuthStore();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Workspace &amp; Shortcuts</DialogTitle>
          <DialogDescription>
            Active environment configuration and keyboard navigation.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 rounded-[6px] border border-[#EAE5DC] bg-[#F3F0E9]/70 p-3 space-y-2 text-xs">
          {user && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#767268]">Account</span>
              <span className="font-mono text-[#151614] truncate">{user.email}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#767268]">Short-link host</span>
            <span className="font-mono text-[#151614] truncate">{constants.backendUrl}</span>
          </div>
        </div>

        <div className="mt-4 divide-y divide-[#EAE5DC] rounded-[6px] border border-[#DDD8CE] bg-[#FDFCF9]">
          {SHORTCUTS.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
              <span className="text-[#43413B]">{item.label}</span>
              <div className="flex items-center gap-1 shrink-0">
                {item.keys.map((k) => (
                  <kbd
                    key={k}
                    className="inline-flex min-w-[22px] items-center justify-center rounded-[3px] border border-[#DDD8CE] bg-[#F3F0E9] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#151614]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
