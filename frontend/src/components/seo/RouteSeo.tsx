import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_ORIGIN = 'https://app.snipr.live';

interface RouteMeta {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  canonicalPath?: string;
}

const DEFAULT_META: RouteMeta = {
  title: 'Snipr — Fast URL Shortener, Custom Aliases & Click Analytics',
  description:
    'Shorten long URLs with custom branded aliases, scheduled expiration, print-ready SVG/PNG QR codes, and real-time click analytics with bot filtering and geo insights.',
  robots: 'index, follow',
  canonicalPath: '/',
};

function resolveRouteMeta(pathname: string): RouteMeta {
  if (pathname === '/') {
    return DEFAULT_META;
  }
  if (pathname === '/login') {
    return {
      title: 'Sign In — Snipr',
      description: 'Sign in to your Snipr workspace to manage short links and view click analytics.',
      robots: 'noindex, nofollow',
    };
  }
  if (pathname === '/register') {
    return {
      title: 'Create Account — Snipr',
      description: 'Create a free Snipr account for custom aliases, expiration controls, and click telemetry.',
      robots: 'noindex, nofollow',
    };
  }
  if (pathname === '/my-urls') {
    return {
      title: 'My Links — Snipr',
      description: 'Manage your shortened URLs, expiration schedules, and QR codes.',
      robots: 'noindex, nofollow',
    };
  }
  if (pathname === '/analytics') {
    return {
      title: 'Analytics — Snipr',
      description: 'Workspace click analytics, audience quality, geographic distribution, and top links.',
      robots: 'noindex, nofollow',
    };
  }
  if (pathname.startsWith('/analytics/')) {
    const shortId = decodeURIComponent(pathname.slice('/analytics/'.length));
    return {
      title: shortId ? `/${shortId} Analytics — Snipr` : 'Link Analytics — Snipr',
      description: 'Detailed click telemetry, unique visitors, referrers, and geo insights for your short link.',
      robots: 'noindex, nofollow',
    };
  }
  return {
    title: 'Page Not Found — Snipr',
    description: 'The requested page could not be found on Snipr.',
    robots: 'noindex, nofollow',
  };
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

export function RouteSeo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = resolveRouteMeta(pathname);
    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'robots', meta.robots);

    const canonicalEl = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (meta.canonicalPath) {
      const href = `${SITE_ORIGIN}${meta.canonicalPath}`;
      if (canonicalEl) {
        canonicalEl.setAttribute('href', href);
      } else {
        const link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        link.setAttribute('href', href);
        document.head.appendChild(link);
      }
    } else if (canonicalEl) {
      canonicalEl.remove();
    }
  }, [pathname]);

  return null;
}
