'use client';

import type { RunState } from '@/lib/research/run';

/** Mini pixel-art FactByte agent (matching the HomeScreen character: dark hair, sunglasses, cream jacket) sitting at a desk. */
function DeskRobot({ label, x, delay }: { label: string; x: number; delay: string }) {
  return (
    <g transform={`translate(${x}, 276)`} shapeRendering="crispEdges">
      {/* Spotlight fixture & soft warm cone */}
      <rect x="40" y="-40" width="14" height="4" fill="#2E3D28" />
      <polygon points="42,-36 52,-36 74,-4 20,-4" fill="#F5F6F0" opacity="0.55" />

      {/* Floating source doc card above desk */}
      <g transform="translate(33, -29)">
        <g className="hq-float-2" style={{ animationDelay: delay }}>
          <rect x="0" y="0" width="28" height="17" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="1.5" />
          <rect x="2" y="2" width="24" height="4" fill="#2E3D28" />
          <rect x="5" y="9" width="16" height="2" fill="#A9B887" />
          <rect x="5" y="13" width="11" height="1.5" fill="#D7DACB" />
        </g>
      </g>

      {/* Hair */}
      <rect x="8" y="2" width="26" height="7" fill="#4A2E1B" />
      <rect x="8" y="0" width="26" height="3" fill="#2E3D28" />
      {/* Head */}
      <rect x="9" y="8" width="24" height="16" fill="#E0AF85" stroke="#2E3D28" strokeWidth="2" />
      {/* Cool Pixel Sunglasses */}
      <rect x="9" y="12" width="24" height="2" fill="#182015" />
      <rect x="11" y="12" width="8" height="6" fill="#182015" />
      <rect x="23" y="12" width="8" height="6" fill="#182015" />
      {/* Sage glint on sunglasses */}
      <rect x="12" y="13" width="3" height="2" fill="#A9B887" className="hq-beacon" style={{ animationDelay: delay }} />
      <rect x="24" y="13" width="3" height="2" fill="#A9B887" className="hq-beacon" style={{ animationDelay: delay }} />
      {/* Light mustache/smile */}
      <rect x="17" y="20" width="8" height="2" fill="#4A2E1B" />

      {/* Jacket + Dark inner tee */}
      <rect x="9" y="24" width="24" height="11" fill="#2E3D28" />
      <rect x="11" y="26" width="7" height="8" fill="#E8E9DF" />
      <rect x="18" y="25" width="6" height="9" fill="#1A2416" />
      <rect x="24" y="26" width="7" height="8" fill="#E8E9DF" />

      {/* Monitor */}
      <rect x="44" y="0" width="42" height="29" fill="#2E3D28" />
      <rect x="47" y="3" width="36" height="23" fill="#F5F6F0" />
      <rect x="61" y="29" width="8" height="5" fill="#2E3D28" />
      {/* Screen content bars */}
      <rect x="51" y="8" width="20" height="2.5" fill="#2E3D28" className="hq-beacon" style={{ animationDelay: delay }} />
      <rect x="51" y="13" width="26" height="2.5" fill="#A9B887" />
      <rect x="51" y="18" width="18" height="2.5" fill="#A9B887" />
      <rect x="51" y="22" width="22" height="2" fill="#E8E9DF" />

      {/* Desk */}
      <rect x="-2" y="34" width="96" height="4" fill="#2E3D28" />
      <rect x="4" y="38" width="4" height="22" fill="#2E3D28" />
      <rect x="84" y="38" width="4" height="22" fill="#2E3D28" />
      {/* Label */}
      <text
        x="46"
        y="53"
        textAnchor="middle"
        fill="#4A5B42"
        fontSize="8.5"
        fontWeight="600"
        fontFamily="var(--font-code), monospace"
        letterSpacing="1.3"
      >
        {label}
      </text>
    </g>
  );
}

/** Animated pixel-art multi-agent Research HQ displayed while agents gather & synthesize tech sources. */
export default function ResearchHQ({ run }: { run: RunState }) {
  const activeStage = run.stages.find((s) => s.status === 'active')?.label?.toUpperCase() ?? 'RESEARCHING';
  const statusHeadline =
    activeStage === 'PLAN'
      ? 'Breaking down tech topic…'
      : activeStage === 'SEARCH'
      ? 'Scouts searching web & arXiv…'
      : activeStage === 'READ' || activeStage === 'SCRAPE'
      ? 'Reading & filtering sources…'
      : activeStage === 'WRITE'
      ? 'Synthesizing final report…'
      : 'Agents gathering evidence…';

  return (
    <section
      aria-label="Research agents working"
      className="gr-in mb-5 overflow-hidden border border-rule bg-paper-hi shadow-[0_24px_60px_-38px_rgba(33,24,22,0.35)]"
    >
      {/* Top query banner (HTML so text truncates cleanly and never overflows) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-soft bg-[#E8E9DF]/55 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-5 w-7 flex-none flex-col overflow-hidden border border-ink bg-paper-hi">
            <span className="h-[5px] w-full bg-rubric" />
            <span className="mx-1 mt-1 h-[2px] w-4 bg-sage" />
            <span className="mx-1 mt-[2px] h-[2px] w-3 bg-paper-deep" />
          </span>
          <p className="truncate border border-rubric/70 bg-paper-hi px-2.5 py-0.5 font-code text-[11.5px] text-ink">
            {run.query}
          </p>
        </div>
        <span className="flex-none font-code text-[10.5px] uppercase tracking-[0.12em] text-ink-3">
          Live HQ
        </span>
      </div>

      {/* Pixel-Art Building Canvas */}
      <div className="bg-[#E8E9DF]/65 px-3 pt-3 sm:px-5">
        <svg
          viewBox="0 0 620 356"
          className="mx-auto block h-auto w-full max-w-[680px]"
          role="img"
          aria-label={`Animated pixel-art robots researching ${run.query}`}
        >
          <defs>
            {/* Subtle Sage dotted wallpaper pattern */}
            <pattern id="hq-dots" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect x="6" y="6" width="2.5" height="2.5" fill="#A9B887" opacity="0.32" />
            </pattern>
            {/* Strict clip for command monitor progress bar */}
            <clipPath id="hq-bar-clip">
              <rect x="18" y="52" width="194" height="6" />
            </clipPath>
          </defs>

          {/* Drifting sky clouds (outer g positions, inner g animates) */}
          <g transform="translate(22, 28)">
            <g className="hq-cloud" opacity="0.72">
              <rect x="0" y="6" width="56" height="8" fill="#F5F6F0" />
              <rect x="12" y="0" width="32" height="6" fill="#F5F6F0" />
            </g>
          </g>
          <g transform="translate(526, 22)">
            <g className="hq-cloud" opacity="0.65" style={{ animationDelay: '-4s' }}>
              <rect x="0" y="6" width="60" height="8" fill="#F5F6F0" />
              <rect x="14" y="0" width="32" height="6" fill="#F5F6F0" />
            </g>
          </g>

          {/* Antenna tower on right roof */}
          <g transform="translate(476, 12)">
            <rect x="8" y="14" width="4" height="82" fill="#2E3D28" />
            <rect x="-2" y="34" width="24" height="2.5" fill="#2E3D28" />
            <rect x="-6" y="52" width="32" height="2.5" fill="#2E3D28" />
            <rect x="-2" y="70" width="24" height="2.5" fill="#2E3D28" />
            <rect x="3" y="0" width="14" height="14" fill="#2E3D28" className="hq-beacon" />
          </g>

          {/* Roof Signboard */}
          <g transform="translate(186, 56)">
            <rect x="0" y="0" width="228" height="36" fill="#2E3D28" />
            <rect x="4" y="4" width="220" height="28" fill="none" stroke="#A9B887" strokeWidth="1" opacity="0.45" />
            <text
              x="114"
              y="22"
              textAnchor="middle"
              fill="#F5F6F0"
              fontSize="12"
              fontWeight="600"
              fontFamily="var(--font-code), monospace"
              letterSpacing="2.2"
            >
              FACTBYTE HQ
            </text>
            <rect x="26" y="36" width="10" height="10" fill="#2E3D28" />
            <rect x="192" y="36" width="10" height="10" fill="#2E3D28" />
          </g>

          {/* Cute waving roof agent (matching HomeScreen character: hair + sunglasses + jacket!) */}
          <g transform="translate(426, 68)" shapeRendering="crispEdges">
            <g className="hq-float-3">
              <rect x="3" y="-4" width="24" height="7" fill="#4A2E1B" />
              <rect x="3" y="-6" width="24" height="3" fill="#2E3D28" />
              <rect x="4" y="2" width="22" height="15" fill="#E0AF85" stroke="#2E3D28" strokeWidth="2" />
              <rect x="6" y="6" width="7" height="5" fill="#182015" />
              <rect x="17" y="6" width="7" height="5" fill="#182015" />
              <rect x="7" y="7" width="2" height="2" fill="#A9B887" className="hq-beacon" />
              <rect x="18" y="7" width="2" height="2" fill="#A9B887" className="hq-beacon" />
              <rect x="11" y="13" width="8" height="2" fill="#4A2E1B" />
              <rect x="5" y="18" width="20" height="15" fill="#2E3D28" />
              <rect x="7" y="20" width="6" height="11" fill="#E8E9DF" />
              <rect x="13" y="20" width="4" height="11" fill="#1A2416" />
              <rect x="17" y="20" width="6" height="11" fill="#E8E9DF" />
              {/* Waving arm */}
              <g className="hq-wave">
                <rect x="25" y="12" width="4" height="12" fill="#E8E9DF" stroke="#2E3D28" strokeWidth="1" />
              </g>
            </g>
          </g>

          {/* Roof Lead Robot Box on left */}
          <g transform="translate(56, 54)">
            <rect x="0" y="0" width="48" height="48" fill="#2E3D28" />
            <rect x="4" y="4" width="40" height="40" fill="#A9B887" />
            <rect x="4" y="4" width="40" height="7" fill="#2E3D28" />
            <circle cx="24" cy="25" r="10.5" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="2" />
            <circle cx="20.5" cy="23" r="2" fill="#2E3D28" />
            <circle cx="27.5" cy="23" r="2" fill="#2E3D28" />
            <rect x="19" y="28" width="10" height="2" fill="#2E3D28" />
          </g>

          {/* Building Outer Shell */}
          <rect x="54" y="102" width="496" height="240" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="5" />
          {/* Dotted Sage Wallpaper inside both floors */}
          <rect x="108" y="106" width="438" height="232" fill="url(#hq-dots)" />

          {/* Floor Divider Beam with pixel rivets */}
          <rect x="54" y="226" width="496" height="8" fill="#2E3D28" />
          {Array.from({ length: 18 }).map((_, i) => (
            <rect key={i} x={118 + i * 24} y={229} width="6" height="2" fill="#A9B887" opacity="0.55" />
          ))}

          {/* Right wall window mullions */}
          <rect x="544" y="128" width="8" height="76" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="2" />
          <rect x="544" y="164" width="8" height="3" fill="#2E3D28" />
          <rect x="544" y="252" width="8" height="72" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="2" />
          <rect x="544" y="286" width="8" height="3" fill="#2E3D28" />

          {/* Elevator shaft on left */}
          <rect x="56" y="104" width="50" height="236" fill="#394A32" />
          {/* Vertical shaft rails */}
          <rect x="64" y="104" width="1.5" height="236" fill="#516448" />
          <rect x="96" y="104" width="1.5" height="236" fill="#516448" />
          {/* Animated research card riding elevator */}
          <g transform="translate(67, 120)">
            <g className="hq-elevator">
              <rect x="0" y="0" width="28" height="22" fill="#F5F6F0" stroke="#2E3D28" strokeWidth="1.5" />
              <rect x="2" y="2" width="24" height="5" fill="#2E3D28" />
              <rect x="5" y="10" width="16" height="2" fill="#A9B887" />
              <rect x="5" y="15" width="12" height="2" fill="#D7DACB" />
            </g>
          </g>

          {/* Ceiling Spotlight for Command Room */}
          <rect x="304" y="105" width="14" height="4" fill="#2E3D28" />
          <polygon points="306,109 316,109 370,132 252,132" fill="#E8E9DF" opacity="0.45" />

          {/* FLOOR 1 — Big Command Monitor */}
          <g transform="translate(196, 128)">
            <rect x="0" y="0" width="230" height="78" fill="#2E3D28" />
            <rect x="4" y="4" width="222" height="70" fill="#F5F6F0" />
            <rect x="110" y="78" width="10" height="16" fill="#2E3D28" />
            <rect x="86" y="92" width="58" height="5" fill="#2E3D28" />

            <text
              x="18"
              y="24"
              fill="#2E3D28"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-code), monospace"
              letterSpacing="1.6"
            >
              ● {activeStage}
            </text>
            <text x="18" y="42" fill="#2E3D28" fontSize="11.5" fontFamily="var(--font-body), sans-serif">
              {statusHeadline}
            </text>

            {/* Clipped animated progress bar (NEVER overflows monitor!) */}
            <rect x="18" y="52" width="194" height="6" fill="#E8E9DF" />
            <g clipPath="url(#hq-bar-clip)">
              <rect x="18" y="52" width="194" height="6" fill="#2E3D28" className="hq-scan" />
            </g>

            <text x="18" y="68" fill="#6B7A62" fontSize="9" fontFamily="var(--font-code), monospace">
              {run.sources.length} SOURCES · {run.pagesScraped} PAGES · {run.subqueries.length} QUERIES
            </text>
          </g>

          {/* Bookshelf on Floor 1 left */}
          <g transform="translate(124, 130)">
            <rect x="0" y="22" width="56" height="3" fill="#2E3D28" />
            <rect x="6" y="5" width="8" height="17" fill="#A9B887" />
            <rect x="18" y="1" width="9" height="21" fill="#2E3D28" />
            <rect x="31" y="6" width="8" height="16" fill="#4A5B42" />
            <rect x="42" y="3" width="8" height="19" fill="#A9B887" />
          </g>

          {/* Floor 1 Analyst Robot at left desk */}
          <g transform="translate(120, 178)">
            <rect x="10" y="0" width="22" height="15" fill="#2E3D28" />
            <rect x="12" y="2" width="18" height="11" fill="#F5F6F0" />
            <rect x="15" y="5" width="3" height="3" fill="#2E3D28" />
            <rect x="23" y="5" width="3" height="3" fill="#2E3D28" />
            <rect x="12" y="16" width="18" height="12" fill="#A9B887" />
            <rect x="0" y="26" width="64" height="4" fill="#2E3D28" />
            <rect x="6" y="30" width="4" height="16" fill="#2E3D28" />
            <rect x="54" y="30" width="4" height="16" fill="#2E3D28" />
            <rect x="38" y="6" width="22" height="18" fill="#2E3D28" />
            <rect x="40" y="8" width="18" height="14" fill="#F5F6F0" />
            <rect x="43" y="12" width="10" height="2" fill="#2E3D28" className="hq-beacon" />
            <rect x="43" y="16" width="12" height="2" fill="#A9B887" />
          </g>

          {/* Patrolling Courier Agent on Floor 1 right (matching HomeScreen character!) */}
          <g transform="translate(494, 178)" shapeRendering="crispEdges">
            <g className="hq-patrol">
              <rect x="2" y="-4" width="22" height="7" fill="#4A2E1B" />
              <rect x="2" y="-6" width="22" height="3" fill="#2E3D28" />
              <rect x="3" y="2" width="20" height="14" fill="#E0AF85" stroke="#2E3D28" strokeWidth="2" />
              <rect x="5" y="6" width="6" height="5" fill="#182015" />
              <rect x="15" y="6" width="6" height="5" fill="#182015" />
              <rect x="6" y="7" width="2" height="2" fill="#A9B887" className="hq-beacon" />
              <rect x="16" y="7" width="2" height="2" fill="#A9B887" className="hq-beacon" />
              <rect x="10" y="12" width="6" height="2" fill="#4A2E1B" />
              <rect x="4" y="17" width="18" height="17" fill="#2E3D28" />
              <rect x="6" y="19" width="5" height="13" fill="#E8E9DF" />
              <rect x="11" y="19" width="4" height="13" fill="#1A2416" />
              <rect x="15" y="19" width="5" height="13" fill="#E8E9DF" />
              <rect x="6" y="34" width="5" height="12" fill="#182015" />
              <rect x="15" y="34" width="5" height="12" fill="#182015" />
            </g>
          </g>

          {/* FLOOR 2 — 4 Scout Robots */}
          <DeskRobot label="WEB" x={122} delay="0s" />
          <DeskRobot label="ARXIV" x={228} delay="0.35s" />
          <DeskRobot label="READER" x={334} delay="0.7s" />
          <DeskRobot label="SYNTH" x={440} delay="1.05s" />
        </svg>
      </div>

      {/* Bottom status bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule-soft bg-paper-hi px-4 py-2.5 font-code text-[11px] text-ink-2 sm:px-5">
        <span className="inline-flex items-center gap-2">
          <i className="h-2 w-2 bg-rubric hq-beacon" aria-hidden="true" />
          {statusHeadline}
        </span>
        <span className="uppercase tracking-[0.1em] text-ink-3">
          {run.sources.length} sources · {run.pagesScraped} pages read
        </span>
      </div>
    </section>
  );
}
