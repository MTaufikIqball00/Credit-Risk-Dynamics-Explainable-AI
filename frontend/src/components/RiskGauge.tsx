import React from 'react';

interface RiskGaugeProps {
  pd: number; // 0..1
  ciLow?: number;
  ciHigh?: number;
  riskCategory: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 180) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const RiskGauge: React.FC<RiskGaugeProps> = ({ pd, ciLow, ciHigh, riskCategory }) => {
  const clampedPd = Math.max(0, Math.min(1, Number(pd) || 0));
  const needleAngle = clampedPd * 180;
  const cx = 110;
  const cy = 98;
  const r = 74;

  const needleTip = polarToCartesian(cx, cy, r - 8, needleAngle);
  const hasCi = typeof ciLow === 'number' && typeof ciHigh === 'number' && ciHigh > ciLow;
  const lowAngle = hasCi ? Math.max(0, Math.min(1, ciLow!)) * 180 : 0;
  const highAngle = hasCi ? Math.max(0, Math.min(1, ciHigh!)) * 180 : 0;

  const tierColor =
    riskCategory === 'LOW'
      ? '#34d399'
      : riskCategory === 'MODERATE'
      ? '#fbbf24'
      : riskCategory === 'HIGH'
      ? '#fb923c'
      : '#fb7185';

  return (
    <div
      className="flex flex-col items-center justify-center bg-slate-950/80 border border-slate-800 rounded-xl p-3"
      data-testid="pd-risk-gauge"
    >
      <svg viewBox="0 0 220 122" className="w-52 h-28 overflow-visible">
        {/* Background Risk Zones: 0-12% LOW, 12-35% MODERATE, 35-65% HIGH, 65-100% VERY_HIGH */}
        <path d={describeArc(cx, cy, r, 0, 0.12 * 180)} fill="none" stroke="#10b981" strokeWidth="11" strokeOpacity="0.32" />
        <path d={describeArc(cx, cy, r, 0.12 * 180, 0.35 * 180)} fill="none" stroke="#f59e0b" strokeWidth="11" strokeOpacity="0.32" />
        <path d={describeArc(cx, cy, r, 0.35 * 180, 0.65 * 180)} fill="none" stroke="#f97316" strokeWidth="11" strokeOpacity="0.32" />
        <path d={describeArc(cx, cy, r, 0.65 * 180, 180)} fill="none" stroke="#f43f5e" strokeWidth="11" strokeOpacity="0.32" />

        {/* 90% Conformal Calibration Interval Arc */}
        {hasCi && highAngle - lowAngle >= 1 && (
          <path
            d={describeArc(cx, cy, r, lowAngle, highAngle)}
            fill="none"
            stroke="#22d3ee"
            strokeWidth="4"
            strokeLinecap="round"
            strokeOpacity="0.85"
          />
        )}

        {/* Needle */}
        <line
          x1={cx}
          y1={cy}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke={tierColor}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx={cx} cy={cy} r="5" fill={tierColor} stroke="#0f172a" strokeWidth="2" />

        {/* Labels */}
        <text x="26" y="114" fill="#64748b" fontSize="9" fontFamily="monospace">0%</text>
        <text x="102" y="16" fill="#64748b" fontSize="9" fontFamily="monospace">50%</text>
        <text x="178" y="114" fill="#64748b" fontSize="9" fontFamily="monospace">100%</text>
        <text
          x={cx}
          y={cy - 18}
          textAnchor="middle"
          fill="#ffffff"
          fontSize="17"
          fontWeight="bold"
          fontFamily="monospace"
        >
          {(clampedPd * 100).toFixed(1)}%
        </text>
        <text
          x={cx}
          y={cy - 4}
          textAnchor="middle"
          fill={tierColor}
          fontSize="9"
          fontWeight="bold"
          fontFamily="monospace"
        >
          {riskCategory}
        </text>
      </svg>
      <div className="flex items-center gap-3 text-[9px] font-mono text-slate-400 mt-1">
        <span className="flex items-center gap-1">
          <span className="w-2 h-0.5 bg-cyan-400 inline-block" /> 90% Conformal CI
        </span>
        <span>Cutoffs: 12% / 35% / 65%</span>
      </div>
    </div>
  );
};
