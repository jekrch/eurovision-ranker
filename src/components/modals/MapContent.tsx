import classNames from 'classnames';
import { geoArea, geoAzimuthalEqualArea, geoCentroid, type GeoProjection } from 'd3-geo';
import React from 'react';
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from 'react-simple-maps';

import geoJson from '../../data/geoJson.json';
import { staggerStyle } from '../../utilities/animationUtil';

type GeographiesProps = React.ComponentProps<typeof Geographies>;
type MapGeographySource = GeographiesProps['geography'];
// the package exports its feature type and its component under the same name,
// so the type is read off what Geographies hands its children
type MapGeography = Parameters<GeographiesProps['children']>[0]['geographies'][number];
type LonLat = [number, number];

/**
 * The map is an equal-area projection turned to face Europe, fitted to the
 * countries in the ranking and drawn at the shape of its box, so whatever is
 * ranked fills the frame on a phone or a wide screen and none of it is cropped.
 */
const EUROPE_ROTATE: [number, number, number] = [-16, -51, 0];
/** the map's drawing width; its height follows the box it's shown in */
const MAP_WIDTH = 800;
/** room around the fitted countries for the badges on the outermost ones */
const FIT_PADDING = 26;
/** what the map frames when nothing it can draw is ranked */
const DEFAULT_FRAME = ['PT', 'IE', 'NO', 'FI', 'UA', 'CY'];

/**
 * Countries too small for the 110m outlines, so the map has no shape for
 * them: they're marked by their rank badge alone, ringed in their heat colour.
 */
const MICROSTATES: Record<string, { name: string; at: LonLat }> = {
  AD: { name: 'Andorra', at: [1.55, 42.55] },
  MC: { name: 'Monaco', at: [7.42, 43.74] },
  MT: { name: 'Malta', at: [14.43, 35.9] },
  SM: { name: 'San Marino', at: [12.46, 43.94] },
};

/**
 * Where a rank badge sits when a country's own centre falls outside it (a
 * crescent like Croatia) or lands somewhere unhelpful.
 */
const LABEL_OVERRIDES: Record<string, LonLat> = {
  HR: [16.2, 45.6],
  IL: [34.85, 31.0],
  // clear of San Marino's badge
  IT: [14.6, 41.5],
};

interface MapContentProps {
  countryCodes: string[];
  isHighlighted: (code: string) => boolean;
  getColorByIndex: (code: string) => string;
  /** the country tapped or clicked, whose label stays open */
  selectedCode: string | null;
  /** a mouse pointer over a country, or off it (null); touch has no hover */
  onHover: (code: string | null) => void;
  /** a tap or click on a ranked country, or on anything else (null) */
  onSelect: (code: string | null) => void;
  /** the map started moving under a pan or zoom */
  onMove: () => void;
}

/**
 * Pointer handlers shared by a country's outline and its badge. Hover follows
 * a mouse only: a tap fires an emulated hover too, and that's the tap's job.
 */
function countryHandlers(
  code: string,
  ranked: boolean,
  onHover: (code: string | null) => void,
  onSelect: (code: string | null) => void,
) {
  return {
    onPointerEnter: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') onHover(code);
    },
    onPointerLeave: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') onHover(null);
    },
    onClick: (e: React.MouseEvent) => {
      // the map's own click (on the sea) clears the selection
      e.stopPropagation();
      onSelect(ranked ? code : null);
    },
  };
}

const preparedGeography = {
  type: 'FeatureCollection',
  features: geoJson.features.map((feature, index) => ({
    ...feature,
    geometry: {
      type: feature.geometry.type,
      coordinates: feature.geometry.coordinates,
    },
    properties: {
      ...feature.properties,
      UNIQUE_KEY: `${feature.properties?.iso_a2_eh || ''}-${feature.properties?.name || ''}-${index}`,
    },
  })),
};

type Feature = (typeof preparedGeography.features)[number];

interface CountryShape {
  name: string;
  /** where its rank badge sits */
  at: LonLat;
  /** what the map frames for it */
  frame: GeoJSON.Geometry;
}

/**
 * Each country's largest piece, and a point inside it for its rank badge, so
 * France is framed and labelled as France rather than stretched toward French
 * Guiana. Computed once, on first use.
 */
let labelPoints: Map<string, CountryShape> | null = null;
function getLabelPoints() {
  if (labelPoints) return labelPoints;
  labelPoints = new Map();
  for (const feature of preparedGeography.features as Feature[]) {
    const code = feature.properties?.iso_a2_eh;
    if (!code || labelPoints.has(code)) continue;
    const geometry = feature.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
    const pieces: GeoJSON.Polygon[] =
      geometry.type === 'MultiPolygon'
        ? geometry.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }))
        : [geometry];
    const largest = pieces.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
    labelPoints.set(code, {
      name: feature.properties?.name || code,
      at: LABEL_OVERRIDES[code] ?? (geoCentroid(largest) as LonLat),
      frame: largest,
    });
  }
  for (const [code, { name, at }] of Object.entries(MICROSTATES)) {
    labelPoints.set(code, { name, at, frame: { type: 'Point', coordinates: at } });
  }
  return labelPoints;
}

/**
 * The projection that fits the ranked countries (Australia has its own inset)
 * into a map of the given height, and the point it centres on, which the
 * zoomable group needs: it pans to its own centre when it mounts, and would
 * otherwise pan to [0, 0], off the west coast of Africa.
 */
function fitProjection(countryCodes: string[], height: number) {
  const points = getLabelPoints();
  const frameOf = (codes: string[]) =>
    codes.filter((code) => code !== 'AU').flatMap((code) => points.get(code)?.frame ?? []);
  const ranked = frameOf(countryCodes);
  const geometries = ranked.length > 1 ? ranked : frameOf(DEFAULT_FRAME);
  const projection: GeoProjection = geoAzimuthalEqualArea()
    .rotate(EUROPE_ROTATE)
    .fitExtent(
      [
        [FIT_PADDING, FIT_PADDING],
        [MAP_WIDTH - FIT_PADDING, height - FIT_PADDING],
      ],
      { type: 'GeometryCollection', geometries },
    );
  const center = projection.invert?.([MAP_WIDTH / 2, height / 2]) as LonLat;
  return { projection, center };
}

const isAustralia = (geo: MapGeography) => geo.properties?.iso_a2_eh === 'AU';
const isNotAustralia = (geo: MapGeography) => !isAustralia(geo);

interface RendererProps {
  filterFn: (geo: MapGeography) => boolean;
  countryCodes: string[];
  isHighlighted: (code: string) => boolean;
  getColorByIndex: (code: string) => string;
  selectedCode: string | null;
  onHover: (code: string | null) => void;
  onSelect: (code: string | null) => void;
}

const GeographyRenderer: React.FC<RendererProps> = React.memo(
  ({ filterFn, countryCodes, isHighlighted, getColorByIndex, selectedCode, onHover, onSelect }) => (
    <Geographies geography={preparedGeography as MapGeographySource}>
      {({ geographies }) =>
        geographies?.filter(filterFn).map((geo) => {
          const properties = geo?.properties;
          if (!properties) return null;
          const countryCode: string | undefined = properties.iso_a2_eh;
          if (!countryCode) return null;

          const index = countryCodes.indexOf(countryCode);
          const highlight = isHighlighted(countryCode);

          return (
            <Geography
              key={properties.UNIQUE_KEY}
              geography={geo}
              {...countryHandlers(countryCode, highlight, onHover, onSelect)}
              // the hover state and the fill's entrance live in index.css
              // under "MAP"; the country's rank colour reaches them through
              // this property
              className={classNames('map-geography', {
                'map-geography--ranked': highlight,
                'map-geography--selected': highlight && countryCode === selectedCode,
              })}
              style={
                {
                  '--map-geography-fill': getColorByIndex(countryCode),
                  ...(highlight ? staggerStyle(index) : {}),
                } as React.CSSProperties
              }
              // react-simple-maps makes every country a tab stop, but there's
              // nothing to do with one once it's focused
              tabIndex={-1}
            />
          );
        })
      }
    </Geographies>
  ),
);
GeographyRenderer.displayName = 'GeographyRenderer';

interface RankBadgesProps {
  countryCodes: string[];
  getColorByIndex: (code: string) => string;
  selectedCode: string | null;
  onHover: (code: string | null) => void;
  onSelect: (code: string | null) => void;
  only: (code: string) => boolean;
}

/**
 * A plain numbered badge on each ranked country, so the map reads without
 * hovering (there's no hover on a phone) and the microstates show at all.
 * Badges hold their size on screen as the map zooms (index.css, "MAP").
 */
const RankBadges: React.FC<RankBadgesProps> = React.memo(
  ({ countryCodes, getColorByIndex, selectedCode, onHover, onSelect, only }) => {
    const points = getLabelPoints();
    // drawn lowest rank first, so where badges overlap the higher rank is on top
    const ranked = countryCodes
      .map((code, index) => ({ code, index, point: points.get(code) }))
      .filter((entry) => entry.point && only(entry.code))
      .reverse();

    return (
      <>
        {ranked.map(({ code, index, point }) => {
          const rank = index + 1;
          const isMicrostate = code in MICROSTATES;
          return (
            <Marker
              key={code}
              coordinates={point!.at}
              data-map-anchor={code}
              {...countryHandlers(code, true, onHover, onSelect)}
              className={classNames('map-badge', {
                'map-badge--selected': code === selectedCode,
              })}
            >
              <g className="map-badge__scale">
                <g className="map-badge__enter" style={staggerStyle(index)}>
                  <circle
                    r={rank > 9 ? 8.5 : 7.5}
                    className={classNames('map-badge__disc', {
                      'map-badge__disc--microstate': isMicrostate,
                    })}
                    style={{ '--map-geography-fill': getColorByIndex(code) } as React.CSSProperties}
                  />
                  <text className="map-badge__label" textAnchor="middle" dy="0.35em">
                    {rank}
                  </text>
                </g>
              </g>
            </Marker>
          );
        })}
      </>
    );
  },
);
RankBadges.displayName = 'RankBadges';

const notAustraliaCode = (code: string) => code !== 'AU';
const australiaCode = (code: string) => code === 'AU';

const MapContent: React.FC<MapContentProps> = ({
  countryCodes,
  isHighlighted,
  getColorByIndex,
  selectedCode,
  onHover,
  onSelect,
  onMove,
}) => {
  const mapRef = React.useRef<HTMLDivElement>(null);
  // the box the map is drawn into, measured before the first paint so the map
  // is drawn at its real shape rather than jumping into it
  const [box, setBox] = React.useState<{ width: number; height: number } | null>(null);

  // the zoom level goes straight to CSS, which scales the badges back down, so
  // zooming never re-renders the map
  const handleMove = React.useCallback(
    ({ zoom }: { zoom?: number }) => {
      if (zoom) mapRef.current?.style.setProperty('--map-zoom', String(zoom));
      onMove();
    },
    [onMove],
  );

  // as does the scale the map is drawn at, which keeps a badge the same size
  // on a phone and a wide screen
  React.useLayoutEffect(() => {
    const root = mapRef.current;
    if (!root) return;
    const measure = (width: number, height: number) => {
      if (!width || !height) return;
      root.style.setProperty('--map-scale', String(width / MAP_WIDTH));
      setBox((prev) =>
        prev && Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height },
      );
    };
    const rect = root.getBoundingClientRect();
    measure(rect.width, rect.height);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) =>
      measure(entry.contentRect.width, entry.contentRect.height),
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // jsdom has no layout, so tests draw at the map's default 4:3
  const height = box ? Math.round((MAP_WIDTH * box.height) / box.width) : 600;
  const rankingKey = countryCodes.join(',');
  const { projection, center } = React.useMemo(
    () => fitProjection(rankingKey ? rankingKey.split(',') : [], height),
    [rankingKey, height],
  );

  const badgeProps = { countryCodes, getColorByIndex, selectedCode, onHover, onSelect };
  const sharedProps = { ...badgeProps, isHighlighted };

  return (
    <div
      ref={mapRef}
      // a tap or click that reaches the map itself (the sea, the frame)
      // closes the open label
      onClick={() => onSelect(null)}
      className="map-heat relative w-full h-[65vh] sm:h-[min(70vh,48vw)] rounded-lg overflow-hidden shadow-lg ring-1"
      style={
        {
          backgroundColor: 'var(--er-surface-primary)',
          '--tw-ring-color': 'var(--er-border-subtle)',
        } as React.CSSProperties
      }
    >
      {/* Main map, fitted to the ranking */}
      <ComposableMap
        className="block w-full h-full"
        projection={projection}
        width={MAP_WIDTH}
        height={height}
      >
        {/* keyed so a refit (new box shape) starts the pan and zoom afresh
            around the new centre */}
        <ZoomableGroup key={height} center={center} minZoom={1} maxZoom={6} onMove={handleMove}>
          <GeographyRenderer {...sharedProps} filterFn={isNotAustralia} />
          <RankBadges {...badgeProps} only={notAustraliaCode} />
        </ZoomableGroup>
      </ComposableMap>

      {/* Australia inset */}
      <div className="absolute bottom-2 left-2 w-[100px] h-[80px] rounded-md border overflow-hidden backdrop-blur-xs bg-(--er-overlay-heavy) border-(--er-border-subtle)">
        <ComposableMap
          projectionConfig={{ scale: 400, center: [134, -26] }}
          width={300}
          height={260}
          style={{ width: '100%', height: '100%' }}
        >
          <GeographyRenderer {...sharedProps} filterFn={isAustralia} />
          <g className="map-badge-inset">
            <RankBadges {...badgeProps} only={australiaCode} />
          </g>
        </ComposableMap>
        <span className="absolute bottom-0 left-0 right-0 text-3xs text-center leading-tight text-(--er-text-muted)">
          Australia
        </span>
      </div>
    </div>
  );
};

export default MapContent;
