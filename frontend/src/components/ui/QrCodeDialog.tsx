import { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './Dialog';
import { Button } from './Button';
import { Switch } from './Switch';
import { cn } from './cn';
import { copyTextWithToast } from '../../utils/clipboard';

export interface QrTarget {
  shortId: string;
  shortUrl: string;
  originalUrl?: string;
}

type QrThemeId = 'ink' | 'pine' | 'obsidian';
type QrEcLevel = 'L' | 'M' | 'Q' | 'H';

const QR_THEMES: Record<
  QrThemeId,
  { label: string; fg: string; bg: string; border: string; captionColor: string }
> = {
  ink: {
    label: 'Ink',
    fg: '#151614',
    bg: '#FDFCF9',
    border: '#DDD8CE',
    captionColor: '#43413B',
  },
  pine: {
    label: 'Pine',
    fg: '#0F6D51',
    bg: '#FDFCF9',
    border: '#0F6D51',
    captionColor: '#0F6D51',
  },
  obsidian: {
    label: 'Obsidian',
    fg: '#FDFCF9',
    bg: '#151614',
    border: '#2B2D29',
    captionColor: '#FDFCF9',
  },
};

const EC_LEVELS: readonly QrEcLevel[] = ['L', 'M', 'Q', 'H'];

const triggerDownload = (href: string, filename: string) => {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.click();
};

export function QrCodeDialog({
  target,
  open,
  onOpenChange,
}: {
  target: QrTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const svgWrapRef = useRef<HTMLDivElement>(null);
  const [themeId, setThemeId] = useState<QrThemeId>('ink');
  const [ecLevel, setEcLevel] = useState<QrEcLevel>('M');
  const [includeCaption, setIncludeCaption] = useState(true);
  const [copied, setCopied] = useState(false);

  if (!target) return null;

  const theme = QR_THEMES[themeId];

  const getSvgBlobUrl = () => {
    const svg = svgWrapRef.current?.querySelector('svg');
    if (!svg) return null;
    const source = new XMLSerializer().serializeToString(svg);
    return URL.createObjectURL(new Blob([source], { type: 'image/svg+xml;charset=utf-8' }));
  };

  const handleCopy = async () => {
    const ok = await copyTextWithToast(target.shortUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  const handleDownloadSvg = () => {
    const url = getSvgBlobUrl();
    if (!url) return;
    triggerDownload(url, `snipr-${target.shortId}.svg`);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    const url = getSvgBlobUrl();
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      const width = 1024;
      const height = includeCaption ? 1144 : 1024;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = theme.bg;
        ctx.fillRect(0, 0, width, height);
        const pad = 88;
        ctx.drawImage(img, pad, pad, width - pad * 2, width - pad * 2);
        if (includeCaption) {
          ctx.fillStyle = theme.captionColor;
          ctx.font = '500 38px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`/${target.shortId}`, width / 2, width + 44);
        }
        triggerDownload(canvas.toDataURL('image/png'), `snipr-${target.shortId}.png`);
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>QR Studio</DialogTitle>
          <DialogDescription className="font-mono text-[#43413B] truncate">
            /{target.shortId}
          </DialogDescription>
        </DialogHeader>

        {/* Specimen Preview */}
        <div className="mt-4 flex flex-col items-center rounded-[6px] border border-[#EAE5DC] bg-[#F3F0E9] p-6">
          <div
            className="flex flex-col items-center rounded-[6px] border p-4 shadow-[0_2px_8px_rgba(21,22,20,0.06)] transition-colors"
            style={{ backgroundColor: theme.bg, borderColor: theme.border }}
          >
            <div ref={svgWrapRef}>
              <QRCodeSVG
                value={target.shortUrl}
                size={184}
                bgColor={theme.bg}
                fgColor={theme.fg}
                level={ecLevel}
              />
            </div>
            {includeCaption && (
              <div
                className="mt-2.5 font-mono text-xs font-medium tracking-[-0.01em]"
                style={{ color: theme.captionColor }}
              >
                /{target.shortId}
              </div>
            )}
          </div>

          <p className="mt-3 max-w-full truncate font-mono text-xs text-[#43413B]">{target.shortUrl}</p>
          {target.originalUrl && (
            <p className="mt-0.5 max-w-full truncate text-[11px] text-[#767268]">{target.originalUrl}</p>
          )}
        </div>

        {/* Studio Controls */}
        <div className="mt-4 space-y-3 rounded-[6px] border border-[#EAE5DC] bg-[#F8F6F1] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
              Palette
            </span>
            <div className="inline-flex items-center gap-1 rounded-[5px] border border-[#DDD8CE] bg-[#EAE6DD]/70 p-0.5">
              {(Object.keys(QR_THEMES) as QrThemeId[]).map((id) => {
                const item = QR_THEMES[id];
                const active = themeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setThemeId(id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer',
                      active
                        ? 'bg-[#FDFCF9] text-[#151614] shadow-[0_1px_2px_rgba(21,22,20,0.08)]'
                        : 'text-[#767268] hover:text-[#151614]'
                    )}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: id === 'obsidian' ? '#151614' : item.fg }}
                    />
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
              Error correction
            </span>
            <div className="inline-flex items-center gap-0.5 rounded-[5px] border border-[#DDD8CE] bg-[#EAE6DD]/70 p-0.5">
              {EC_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setEcLevel(lvl)}
                  className={cn(
                    'rounded-[4px] px-2 py-0.5 font-mono text-[11px] font-medium transition-colors cursor-pointer',
                    ecLevel === lvl
                      ? 'bg-[#FDFCF9] text-[#151614] shadow-[0_1px_2px_rgba(21,22,20,0.08)]'
                      : 'text-[#767268] hover:text-[#151614]'
                  )}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between pt-0.5 text-xs text-[#43413B] cursor-pointer select-none">
            <span>Include slug caption</span>
            <Switch
              checked={includeCaption}
              onCheckedChange={setIncludeCaption}
              aria-label="Include slug caption"
            />
          </label>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <Button variant="primary" size="sm" onClick={() => void handleCopy()}>
            {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownloadSvg}>
            <Download className="h-3.5 w-3.5" />
            SVG
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownloadPng}>
            <Download className="h-3.5 w-3.5" />
            PNG 1024
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
