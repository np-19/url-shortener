import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, Geometry } from 'geojson';
import worldAtlas from 'world-atlas/countries-110m.json';
import type { BreakdownItem } from '../../hooks/useAnalytics';
import { formatCountryLabel } from '../../utils/analyticsFormatters';
import { NUMERIC_TO_ISO2 } from '../../utils/countryIsoMap';
import { cn } from '../ui/cn';

interface CountryProperties {
  name?: string;
}

type CountryFeature = Feature<Geometry, CountryProperties> & {
  id?: string | number;
};

interface GeoMapPanelProps {
  countries: BreakdownItem[];
}

const MAP_WIDTH = 800;
const MAP_HEIGHT = 390;

const LAND_BASE = '#E6E1D6';
const LAND_HOVER = '#D4CEC0';
const CHOROPLETH_SCALE = ['#CFE7DC', '#7DC2A9', '#358E70', '#0F6D51'] as const;

function getFillColor(count: number, maxCount: number): string {
  if (count <= 0 || maxCount <= 0) return LAND_BASE;
  const ratio = count / maxCount;
  if (ratio >= 0.72) return CHOROPLETH_SCALE[3];
  if (ratio >= 0.42) return CHOROPLETH_SCALE[2];
  if (ratio >= 0.16) return CHOROPLETH_SCALE[1];
  return CHOROPLETH_SCALE[0];
}

const WORLD_FEATURES: CountryFeature[] = (() => {
  const topology = worldAtlas as unknown as Topology<{
    countries: GeometryCollection<CountryProperties>;
  }>;
  const geo = feature(topology, topology.objects.countries);
  if (geo.type !== 'FeatureCollection') return [];
  // Exclude Antarctica ('010') so inhabited continents fill the viewport cleanly
  return (geo.features as CountryFeature[]).filter((f) => String(f.id ?? '').padStart(3, '0') !== '010');
})();

const PROJECTION = geoNaturalEarth1()
  .scale(152)
  .translate([MAP_WIDTH / 2, MAP_HEIGHT / 2 + 22]);

const PATH_GENERATOR = geoPath(PROJECTION);

export function GeoMapPanel({ countries }: GeoMapPanelProps) {
  const [hovered, setHovered] = useState<{
    iso2: string;
    name: string;
    count: number;
    percentage: number;
    x: number;
    y: number;
  } | null>(null);

  const countryMap = useMemo(() => {
    const map = new Map<string, BreakdownItem>();
    for (const item of countries) {
      map.set(item.key.trim().toUpperCase(), item);
    }
    return map;
  }, [countries]);

  const maxCount = useMemo(
    () => countries.reduce((max, item) => Math.max(max, item.count), 0),
    [countries]
  );

  const renderedPaths = useMemo(
    () =>
      WORLD_FEATURES.map((feat, idx) => {
        const numericId = feat.id != null ? String(feat.id).padStart(3, '0') : '';
        const iso2 = numericId ? (NUMERIC_TO_ISO2[numericId] ?? '') : '';
        const d = PATH_GENERATOR(feat) ?? '';
        const name = feat.properties?.name ?? (iso2 ? formatCountryLabel(iso2).name : 'Unknown');
        return { key: `${numericId || 'un'}-${name}-${idx}`, iso2, name, d };
      }).filter((item) => item.d.length > 0),
    []
  );

  const activeCountriesCount = countries.filter((c) => c.key.toUpperCase() !== 'UNKNOWN').length;

  return (
    <section className="surface-paper rounded-[6px] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DC] px-5 py-3.5">
        <div>
          <h2 className="font-editorial text-lg font-medium tracking-[-0.015em] text-[#151614]">
            Geographic reach
          </h2>
          <p className="text-xs text-[#767268]">
            {activeCountriesCount > 0
              ? `Clicks recorded across ${activeCountriesCount} ${activeCountriesCount === 1 ? 'country' : 'countries'}`
              : 'Visitor distribution by country'}
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] text-[#767268]">
          <span>Low</span>
          <div className="flex items-center gap-0.5">
            <span className="h-2.5 w-3.5 rounded-[1px]" style={{ backgroundColor: LAND_BASE }} />
            {CHOROPLETH_SCALE.map((color) => (
              <span
                key={color}
                className="h-2.5 w-3.5 rounded-[1px]"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <span>High</span>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-[#EAE5DC] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Interactive Choropleth Map */}
        <div className="relative bg-[#F7F5EF]/60 p-3 sm:p-4 lg:col-span-8">
          <svg
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            className="h-auto w-full max-h-[340px] select-none"
            role="img"
            aria-label="World map of link clicks by country"
            onMouseLeave={() => setHovered(null)}
          >
            <g>
              {renderedPaths.map((country) => {
                const stats = country.iso2 ? countryMap.get(country.iso2) : undefined;
                const count = stats?.count ?? 0;
                const percentage = stats?.percentage ?? 0;
                const isHovered = hovered?.name === country.name;
                const fill = isHovered && count === 0 ? LAND_HOVER : getFillColor(count, maxCount);

                return (
                  <path
                    key={country.key}
                    d={country.d}
                    fill={fill}
                    stroke={isHovered ? '#151614' : '#FDFCF9'}
                    strokeWidth={isHovered ? 0.9 : 0.45}
                    className="transition-colors duration-150 cursor-pointer"
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                      if (!rect) return;
                      setHovered({
                        iso2: country.iso2 || '--',
                        name: country.name,
                        count,
                        percentage,
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                      });
                    }}
                  />
                );
              })}
            </g>
          </svg>

          {hovered && (
            <div
              className="pointer-events-none absolute z-20 rounded-[5px] border border-[#2B2D29] bg-[#151614] px-2.5 py-1.5 text-xs text-[#FDFCF9] shadow-[0_10px_28px_rgba(21,22,20,0.22)]"
              style={{
                left: Math.min(Math.max(hovered.x + 12, 12), 540),
                top: Math.max(hovered.y - 46, 10),
              }}
            >
              <div className="flex items-center gap-1.5 font-medium">
                <span className="font-mono text-[10px] text-[#34D399]">{hovered.iso2}</span>
                <span>{hovered.name}</span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#A8A399]">
                {hovered.count.toLocaleString()} {hovered.count === 1 ? 'click' : 'clicks'}
                {hovered.count > 0 && ` · ${hovered.percentage}%`}
              </div>
            </div>
          )}
        </div>

        {/* Ranked Country List */}
        <div className="p-4 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[#767268]">
              Top Countries
            </span>
            <span className="font-mono text-[10px] text-[#767268]">Share</span>
          </div>

          {countries.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-[5px] border border-dashed border-[#EAE5DC] bg-[#F3F0E9]/40 text-xs text-[#767268]">
              No geographic data in this range.
            </div>
          ) : (
            <div className="space-y-1.5">
              {countries.slice(0, 7).map((item, idx) => {
                const { code, name } = formatCountryLabel(item.key);
                const isLeader = idx === 0;
                return (
                  <div
                    key={item.key}
                    className="relative flex items-center justify-between gap-2 overflow-hidden rounded-[4px] border border-[#EAE5DC]/70 bg-[#FDFCF9] px-2.5 py-1.5 text-xs"
                  >
                    <div
                      className={cn(
                        'pointer-events-none absolute inset-y-0 left-0',
                        isLeader ? 'bg-[#E5F1EC]' : 'bg-[#EAE6DD]/75'
                      )}
                      style={{ width: `${Math.max(item.percentage, 3)}%` }}
                    />
                    <div className="relative flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] font-semibold text-[#767268] shrink-0 w-5">
                        {code}
                      </span>
                      <span className="truncate font-medium text-[#151614]">{name}</span>
                    </div>
                    <div className="relative flex items-center gap-2 shrink-0 font-mono tabular-nums text-[11px]">
                      <span className="font-semibold text-[#151614]">
                        {item.count.toLocaleString()}
                      </span>
                      <span
                        className={cn(
                          'w-9 text-right',
                          isLeader ? 'text-[#0B563F]' : 'text-[#767268]'
                        )}
                      >
                        {item.percentage}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
