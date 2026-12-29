import React from 'react';
import { ArrowRight } from 'lucide-react';

/**
 * Smooth miniature SVG sparkline rendered inside floating white KPI cards.
 */
export function KpiSparkline({ points = [0, 0, 0, 0, 0, 0], color = '#2563EB', idSuffix = 'kpi' }) {
  const w = 78;
  const h = 28;
  const padX = 3;
  const padY = 4;

  const numeric = points.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 0));
  const minVal = Math.min(...numeric);
  const maxVal = Math.max(...numeric);
  const span = maxVal - minVal;

  const coords = numeric.map((val, idx) => {
    const x = padX + (idx / Math.max(1, numeric.length - 1)) * (w - padX * 2);
    const y =
      span === 0
        ? h - padY - 4
        : h - padY - ((val - minVal) / span) * (h - padY * 2);
    return [x, y];
  });

  // Smooth quadratic midpoint path
  let pathD = '';
  coords.forEach(([x, y], i) => {
    if (i === 0) {
      pathD = `M ${x.toFixed(1)},${y.toFixed(1)}`;
    } else {
      const [px, py] = coords[i - 1];
      const mx = ((px + x) / 2).toFixed(1);
      const my = ((py + y) / 2).toFixed(1);
      pathD += ` Q ${px.toFixed(1)},${py.toFixed(1)} ${mx},${my}`;
      if (i === coords.length - 1) {
        pathD += ` T ${x.toFixed(1)},${y.toFixed(1)}`;
      }
    }
  });

  const areaD = `${pathD} L ${coords[coords.length - 1][0].toFixed(1)},${h} L ${coords[0][0].toFixed(1)},${h} Z`;
  const gradId = `spark-grad-${idSuffix}`;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="floating-kpi-spark" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={pathD} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Floating white KPI card overlapping the dark gradient hero banner.
 */
export function FloatingKpiCard({
  label,
  value,
  subValue = null,
  badgeText = '',
  badgeTone = 'green', // 'green' | 'amber' | 'blue' | 'slate'
  caption = '',
  icon: Icon = null,
  sparkPoints = null,
  sparkColor = '#2563EB',
  progressPct = null,
  onClick,
  idSuffix = 'card',
}) {
  return (
    <div
      className="floating-kpi-card"
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="floating-kpi-head">
        <span className="floating-kpi-label">{label}</span>
        {Icon && (
          <span className="floating-kpi-icon-wrap">
            <Icon size={17} />
          </span>
        )}
      </div>

      <div className="floating-kpi-mid">
        <div className="floating-kpi-val-group">
          <span className="floating-kpi-val">{value}</span>
          {subValue !== null && subValue !== undefined && (
            <span className="floating-kpi-subval">/{subValue}</span>
          )}
          {badgeText && (
            <span className={`floating-kpi-pill tone-${badgeTone}`}>{badgeText}</span>
          )}
        </div>
      </div>

      <div className="floating-kpi-foot">
        <span className="floating-kpi-caption">{caption}</span>
        {progressPct !== null && progressPct !== undefined ? (
          <div className="floating-kpi-goalbar" title={`${Math.min(100, Math.max(0, progressPct))}%`}>
            <div
              className="floating-kpi-goalbar-fill"
              style={{
                width: `${Math.min(100, Math.max(0, Number(progressPct) || 0))}%`,
                backgroundColor: sparkColor,
              }}
            />
          </div>
        ) : (
          sparkPoints && <KpiSparkline points={sparkPoints} color={sparkColor} idSuffix={idSuffix} />
        )}
      </div>
    </div>
  );
}

/**
 * Pastel horizontal recruitment/career progression pipeline card.
 */
export function PastelPipeline({ title = 'Campus Recruitment Pipeline', badgeText = 'Live Progression', stages = [] }) {
  return (
    <div className="dashboard-card-panel pastel-pipeline-panel">
      <div className="panel-header">
        <h3>{title}</h3>
        {badgeText && <span className="pipeline-live-pill">{badgeText}</span>}
      </div>

      <div className="pastel-pipeline-track">
        {stages.map((st, idx) => (
          <React.Fragment key={st.key || st.label}>
            <div className={`pastel-stage-card tone-${st.tone || 'blue'}`}>
              <div className="pastel-stage-badge">{st.count}</div>
              <div className="pastel-stage-label">{st.label}</div>
              {st.subtext && <div className="pastel-stage-sub">{st.subtext}</div>}
            </div>
            {idx < stages.length - 1 && (
              <div className="pastel-stage-arrow" aria-hidden="true">
                <ArrowRight size={17} />
              </div>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

/**
 * Side-by-side Analytics Card: Left smooth SVG Trend Line + Right Multi-Segment SVG Donut.
 */
export function RecruitmentAnalyticsCard({
  title = 'Placement & Recruitment Analytics',
  trendTitle = 'Applications & Placements Trend',
  primaryLabel = 'Applications',
  secondaryLabel = 'Placements',
  primaryColor = '#3B82F6',
  secondaryColor = '#10B981',
  trendSeries = [],
  donutTitle = 'Placement Pipeline Status',
  donutCenterValue = 0,
  donutCenterLabel = 'Candidates',
  donutCenterSub = 'Active',
  donutSegments = [],
  footerLabel = 'Drive Success Rate',
  footerPct = 0,
  timeframe = '6m',
  onTimeframeChange,
}) {
  // SVG Trend Line Geometry
  const W = 340;
  const H = 175;
  const padL = 26;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const rawMax = Math.max(
    4,
    ...trendSeries.map((d) => Math.max(d.primary || 0, d.secondary || 0))
  );
  const yMax = Math.ceil(rawMax / 2) * 2 || 4;
  const yTicks = [0, Math.round(yMax * 0.25), Math.round(yMax * 0.5), Math.round(yMax * 0.75), yMax];

  const getCoords = (key) =>
    trendSeries.map((d, i) => {
      const x = padL + (i / Math.max(1, trendSeries.length - 1)) * plotW;
      const y = padT + plotH - ((d[key] || 0) / yMax) * plotH;
      return { x, y, val: d[key] || 0, label: d.label };
    });

  const buildSmoothPath = (pts) => {
    if (!pts.length) return '';
    if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
    let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i += 1) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const cx = ((p0.x + p1.x) / 2).toFixed(1);
      d += ` C ${cx},${p0.y.toFixed(1)} ${cx},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const primaryPts = getCoords('primary');
  const secondaryPts = getCoords('secondary');
  const primaryPath = buildSmoothPath(primaryPts);
  const secondaryPath = buildSmoothPath(secondaryPts);
  const primaryArea =
    primaryPts.length > 0
      ? `${primaryPath} L ${primaryPts[primaryPts.length - 1].x.toFixed(1)},${padT + plotH} L ${primaryPts[0].x.toFixed(1)},${padT + plotH} Z`
      : '';

  // Donut Ring Geometry
  const R = 48;
  const CIRC = 2 * Math.PI * R;
  const segSum = donutSegments.reduce((s, seg) => s + Math.max(0, seg.count || 0), 0);
  let cumulativeFrac = 0;

  return (
    <div className="dashboard-card-panel analytics-overview-card">
      <div className="panel-header analytics-card-header">
        <h3>{title}</h3>
        {onTimeframeChange && (
          <select
            className="analytics-timeframe-select"
            value={timeframe}
            onChange={(e) => onTimeframeChange(e.target.value)}
            aria-label="Select analytics timeframe"
          >
            <option value="6m">Last 6 Months</option>
            <option value="3m">Last 3 Months</option>
            <option value="30d">Last 30 Days</option>
            <option value="12m">Last 12 Months</option>
          </select>
        )}
      </div>

      <div className="analytics-dual-grid">
        {/* Left: Dual Trend Line Chart */}
        <div className="analytics-subpanel">
          <div className="analytics-subpanel-title">{trendTitle}</div>
          <div className="analytics-legend-inline">
            <span className="legend-dot-item">
              <i style={{ background: primaryColor }} />
              {primaryLabel}
            </span>
            <span className="legend-dot-item">
              <i style={{ background: secondaryColor }} />
              {secondaryLabel}
            </span>
          </div>

          <div className="analytics-svg-wrap">
            <svg viewBox={`0 0 ${W} ${H}`} className="analytics-trend-svg" role="img" aria-label={trendTitle}>
              <defs>
                <linearGradient id="analyticsBlueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={primaryColor} stopOpacity="0.16" />
                  <stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {yTicks.map((tick) => {
                const y = padT + plotH - (tick / yMax) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray={tick === 0 ? undefined : '3,3'}
                      strokeWidth="1"
                    />
                    <text x={padL - 7} y={y + 3.5} textAnchor="end" fontSize="10" fill="#94A3B8">
                      {tick}
                    </text>
                  </g>
                );
              })}

              {primaryArea && <path d={primaryArea} fill="url(#analyticsBlueFill)" />}
              {primaryPath && (
                <path d={primaryPath} fill="none" stroke={primaryColor} strokeWidth="2.2" strokeLinecap="round" />
              )}
              {secondaryPath && (
                <path d={secondaryPath} fill="none" stroke={secondaryColor} strokeWidth="2.2" strokeLinecap="round" />
              )}

              {primaryPts.map((pt, i) => (
                <g key={`lbl-${pt.label}-${i}`}>
                  <circle cx={pt.x} cy={pt.y} r="3.4" fill={primaryColor} stroke="#FFFFFF" strokeWidth="1.4">
                    <title>{`${pt.label}: ${pt.val} ${primaryLabel}`}</title>
                  </circle>
                  <circle
                    cx={secondaryPts[i].x}
                    cy={secondaryPts[i].y}
                    r="3.4"
                    fill={secondaryColor}
                    stroke="#FFFFFF"
                    strokeWidth="1.4"
                  >
                    <title>{`${secondaryPts[i].label}: ${secondaryPts[i].val} ${secondaryLabel}`}</title>
                  </circle>
                  <text x={pt.x} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748B">
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Right: Multi-Segment Donut Chart */}
        <div className="analytics-subpanel analytics-donut-col">
          <div className="analytics-subpanel-title">{donutTitle}</div>

          <div className="donut-and-legend">
            <div className="donut-svg-box">
              <svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label={donutTitle}>
                <circle cx="64" cy="64" r={R} fill="none" stroke="#E2E8F0" strokeWidth="15" />
                {segSum > 0 &&
                  donutSegments.map((seg) => {
                    const count = Math.max(0, seg.count || 0);
                    if (count === 0) return null;
                    const frac = count / segSum;
                    const dash = frac * CIRC;
                    const offset = -cumulativeFrac * CIRC;
                    cumulativeFrac += frac;
                    return (
                      <circle
                        key={seg.label}
                        cx="64"
                        cy="64"
                        r={R}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="15"
                        strokeDasharray={`${dash} ${CIRC - dash}`}
                        strokeDashoffset={offset}
                        transform="rotate(-90 64 64)"
                      >
                        <title>{`${seg.label}: ${count}`}</title>
                      </circle>
                    );
                  })}
              </svg>
              <div className="donut-center-overlay">
                <div className="donut-center-num">{donutCenterValue}</div>
                <div className="donut-center-txt">{donutCenterLabel}</div>
                <div className="donut-center-sub">{donutCenterSub}</div>
              </div>
            </div>

            <div className="donut-legend-list">
              {donutSegments.map((seg) => {
                const pct = segSum > 0 ? Math.round(((seg.count || 0) / segSum) * 100) : 0;
                return (
                  <div key={seg.label} className="donut-legend-row">
                    <span className="donut-legend-left">
                      <i style={{ background: seg.color }} />
                      <span>{seg.label}</span>
                    </span>
                    <span className="donut-legend-pct">{pct}%</span>
                  </div>
                );
              })}

              <div className="donut-rate-block">
                <div className="donut-rate-head">
                  <span>{footerLabel}</span>
                  <span>{Math.min(100, Math.max(0, Math.round(footerPct)))}%</span>
                </div>
                <div className="donut-rate-track">
                  <div
                    className="donut-rate-fill"
                    style={{ width: `${Math.min(100, Math.max(0, footerPct))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
