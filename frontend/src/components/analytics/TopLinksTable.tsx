import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Copy, QrCode } from 'lucide-react';
import type { TrendingUrl } from '../../hooks/useAnalytics';
import urlService from '../../services/urlService';
import { copyTextWithToast } from '../../utils/clipboard';
import { extractUrlParts, getLinkStatus } from '../../utils/url';
import type { QrTarget } from '../ui/QrCodeDialog';
import { ScrollArea } from '../ui/ScrollArea';
import { SiteFavicon } from '../ui/SiteFavicon';
import { StatusIndicator } from '../ui/StatusIndicator';
import { IconTooltipButton } from '../ui/Tooltip';

export function TopLinksTable({
  links,
  onOpenQr,
}: {
  links: TrendingUrl[];
  onOpenQr: (target: QrTarget) => void;
}) {
  const navigate = useNavigate();

  const maxClicks = useMemo(
    () => links.reduce((max, item) => Math.max(max, item.windowClicks), 1),
    [links]
  );

  if (links.length === 0) return null;

  return (
    <section className="surface-paper rounded-[6px] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#EAE5DC] px-4 py-3">
        <h2 className="font-editorial text-lg font-medium tracking-[-0.015em] text-[#151614]">
          Top links
        </h2>
        <span className="font-mono text-[11px] text-[#767268]">{links.length} ranked</span>
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden md:block">
        <ScrollArea orientation="horizontal" className="w-full">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#EAE5DC] bg-[#F3F0E9]/60 font-mono text-[10px] font-medium uppercase tracking-[0.06em] text-[#767268]">
                <th className="w-10 px-4 py-2.5">#</th>
                <th className="px-4 py-2.5">Link</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Window clicks</th>
                <th className="px-4 py-2.5 text-right">Unique</th>
                <th className="px-4 py-2.5 text-right">Bots</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE5DC]">
              {links.map((item, idx) => {
                const shortUrl = urlService.getShortUrl(item.shortId);
                const detailPath = `/analytics/${encodeURIComponent(item.shortId)}`;
                const { host, path } = extractUrlParts(item.originalUrl);
                const pct = Math.round((item.windowClicks / maxClicks) * 100);

                return (
                  <tr
                    key={item.shortId}
                    onClick={() => navigate(detailPath)}
                    className="transition-colors hover:bg-[#F3F0E9]/70 cursor-pointer"
                  >
                    <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-[#767268]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-3 max-w-[320px]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SiteFavicon host={host} />
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-semibold text-[#151614] truncate">
                            /{item.shortId}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-[#767268]">
                            <span className="font-medium text-[#43413B]">{host}</span>
                            {path}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusIndicator status={getLinkStatus(item.expiresAt)} pill />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-col items-end gap-1">
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#151614]">
                          {item.windowClicks.toLocaleString()}
                        </span>
                        <span className="h-[2px] w-14 overflow-hidden rounded-[1px] bg-[#EAE6DD]">
                          <span
                            className="block h-full bg-[#0F6D51]"
                            style={{ width: `${Math.max(pct, 4)}%` }}
                          />
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#43413B]">
                      {item.uniqueClicks.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#767268]">
                      {item.botClicks.toLocaleString()}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <IconTooltipButton
                          label="Copy"
                          icon={<Copy className="h-3.5 w-3.5" />}
                          onClick={() => void copyTextWithToast(shortUrl)}
                        />
                        <IconTooltipButton
                          label="QR Studio"
                          icon={<QrCode className="h-3.5 w-3.5" />}
                          onClick={() =>
                            onOpenQr({ shortId: item.shortId, shortUrl, originalUrl: item.originalUrl })
                          }
                        />
                        <IconTooltipButton
                          label="Details"
                          icon={<ArrowRight className="h-3.5 w-3.5" />}
                          onClick={() => navigate(detailPath)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollArea>
      </div>

      {/* Mobile Cards */}
      <div className="divide-y divide-[#EAE5DC] md:hidden">
        {links.map((item, idx) => {
          const shortUrl = urlService.getShortUrl(item.shortId);
          const detailPath = `/analytics/${encodeURIComponent(item.shortId)}`;
          const { host } = extractUrlParts(item.originalUrl);

          return (
            <div
              key={item.shortId}
              onClick={() => navigate(detailPath)}
              className="p-3.5 space-y-2.5 active:bg-[#F3F0E9]/70 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-[#767268]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#151614] truncate">
                      /{item.shortId}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#767268]">{host}</div>
                </div>
                <StatusIndicator status={getLinkStatus(item.expiresAt)} pill />
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                  <span className="font-semibold text-[#151614]">
                    {item.windowClicks.toLocaleString()} clicks
                  </span>
                  <span className="text-[#0F6D51]">{item.uniqueClicks.toLocaleString()} uniq</span>
                </div>

                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <IconTooltipButton
                    label="Copy"
                    icon={<Copy className="h-3.5 w-3.5" />}
                    onClick={() => void copyTextWithToast(shortUrl)}
                  />
                  <IconTooltipButton
                    label="QR Studio"
                    icon={<QrCode className="h-3.5 w-3.5" />}
                    onClick={() =>
                      onOpenQr({ shortId: item.shortId, shortUrl, originalUrl: item.originalUrl })
                    }
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
