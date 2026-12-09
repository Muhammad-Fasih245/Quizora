import React from 'react';

const BARS = [
  { x: 36, height: 145, width: 34, color: 'rgba(255, 255, 255, 0.06)', delay: '0.06s' },
  { x: 118, height: 190, width: 34, color: 'rgba(110, 231, 183, 0.09)', delay: '0.14s' },
  { x: 200, height: 225, width: 34, color: 'rgba(52, 211, 153, 0.10)', delay: '0.22s' },
  { x: 282, height: 270, width: 34, color: 'rgba(255, 255, 255, 0.08)', delay: '0.30s' },
  { x: 364, height: 325, width: 34, color: 'rgba(110, 231, 183, 0.12)', delay: '0.38s' },
  { x: 446, height: 375, width: 34, color: 'rgba(52, 211, 153, 0.14)', delay: '0.46s' },
  { x: 528, height: 435, width: 34, color: 'rgba(110, 231, 183, 0.16)', delay: '0.54s' },
  { x: 610, height: 495, width: 34, color: 'rgba(167, 243, 208, 0.18)', delay: '0.62s' },
  { x: 692, height: 555, width: 34, color: 'rgba(167, 243, 208, 0.21)', delay: '0.70s' },
];

const NODES = [
  { cx: 53, cy: 595, delay: '0.25s' },
  { cx: 135, cy: 545, delay: '0.42s' },
  { cx: 217, cy: 500, delay: '0.58s' },
  { cx: 299, cy: 445, delay: '0.75s' },
  { cx: 381, cy: 385, delay: '0.92s' },
  { cx: 463, cy: 320, delay: '1.10s' },
  { cx: 545, cy: 250, delay: '1.28s' },
  { cx: 627, cy: 175, delay: '1.46s' },
  { cx: 709, cy: 96, delay: '1.65s', peak: true },
];

const CURVE_PATH =
  'M -15 628 C 25 612, 35 604, 53 595 C 88 576, 104 562, 135 545 C 168 526, 184 518, 217 500 C 252 480, 266 465, 299 445 C 334 422, 348 408, 381 385 C 414 360, 430 344, 463 320 C 498 294, 512 276, 545 250 C 578 222, 595 202, 627 175 C 660 146, 682 122, 709 96 C 736 70, 768 48, 815 24';

const AREA_PATH = `${CURVE_PATH} L 815 720 L -15 720 Z`;

export const LoginShowcaseGraph: React.FC = () => {
  return (
    <div
      className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 800 700"
        preserveAspectRatio="none"
        className="w-full h-full"
      >
        <defs>
          <linearGradient id="qBgLineGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(110, 231, 183, 0.35)" />
            <stop offset="50%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>

          <linearGradient id="qBgAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.24" />
            <stop offset="65%" stopColor="#10b981" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
          </linearGradient>

          <filter id="qBgIgniteGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Wide subtle grid horizon lines */}
        {[140, 260, 380, 500, 620].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="800"
            y2={y}
            stroke="rgba(255,255,255,0.06)"
            strokeDasharray="6 8"
          />
        ))}

        {/* Tall rising cohort bars anchored along the full bottom */}
        {BARS.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={700 - bar.height}
            width={bar.width}
            height={bar.height}
            rx="8"
            fill={bar.color}
            className="q-graph-bar"
            style={{ animationDelay: bar.delay }}
          />
        ))}

        {/* Illuminated area fill behind curve */}
        <path
          d={AREA_PATH}
          fill="url(#qBgAreaGrad)"
          className="q-graph-area"
        />

        {/* Soft luminous ambient trail */}
        <path
          d={CURVE_PATH}
          pathLength={100}
          fill="none"
          stroke="#34d399"
          strokeWidth="10"
          strokeLinecap="round"
          opacity="0.28"
          filter="url(#qBgIgniteGlow)"
          className="q-graph-line"
        />

        {/* Crisp ignited main trajectory */}
        <path
          d={CURVE_PATH}
          pathLength={100}
          fill="none"
          stroke="url(#qBgLineGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="q-graph-line"
        />

        {/* Continuous traveling luminous orb */}
        <circle
          r="5"
          fill="#ffffff"
          filter="url(#qBgIgniteGlow)"
          opacity="0.9"
        >
          <animateMotion
            dur="4.4s"
            repeatCount="indefinite"
            begin="1.5s"
            path={CURVE_PATH}
          />
        </circle>

        {/* Igniting milestone nodes */}
        {NODES.map((node) => (
          <g key={node.cx}>
            {node.peak && (
              <circle
                cx={node.cx}
                cy={node.cy}
                r="11"
                fill="rgba(167, 243, 208, 0.35)"
                className="q-graph-pulse"
              />
            )}
            <circle
              cx={node.cx}
              cy={node.cy}
              r={node.peak ? 6.5 : 4.5}
              fill={node.peak ? '#ffffff' : '#6ee7b7'}
              stroke="rgba(15, 59, 36, 0.85)"
              strokeWidth="2"
              filter={node.peak ? 'url(#qBgIgniteGlow)' : undefined}
              className="q-graph-node"
              style={{ animationDelay: node.delay }}
            />
          </g>
        ))}
      </svg>
    </div>
  );
};
