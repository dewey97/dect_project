"use client";

import React from "react";
import { motion, MotionValue, useTransform } from "framer-motion";

interface LandingLogoMotionProps {
  /**
   * Progress of the logo animation (0 to 1).
   * 0.00 - 0.15: Hold the app emblem — glass centred on the Yellow X, emblem size, cut-out stroke.
   * 0.15 - 0.60: Glass travels from the X to its home slot (letter O), growing to wordmark size;
   *              P and L are pulled out behind it while the whole mark slides from centre to left.
   * 0.60 - 0.75: R and E are pulled out, wordmark settles.
   * 0.75 - 0.95: "Có Gì Đặc Biệt?" reveals.
   */
  progress: MotionValue<number>;
  className?: string;
}

/*
 * Geometry (980x250 wordmark space, measured from public/brand/logo_*_layer.png
 * and the app emblem public/brand/mark-dark.png):
 * - Yellow X: x 0..272, y 7..243 → centre (136, 125).
 * - Glass home (letter O): ring centre (597.5, 124), outer radius 77, ring width 15.5.
 * - Emblem: glass centred on X centre, scale 0.79 of home size,
 *   background-coloured stroke ≈ 0.8 × ring width around the ring only (handle sits straight on the X).
 */
const GLASS_CX = 597;
const GLASS_CY = 124.2;
const EMBLEM_SCALE = 0.79;
// Emblem glass centre measured on mark-dark.png, mapped into wordmark space.
const EMBLEM_CX = 136.4;
const EMBLEM_CY = 123.5;
const EMBLEM_SHIFT_X = `${(((EMBLEM_CX - GLASS_CX) / 980) * 100).toFixed(3)}%`;
const EMBLEM_SHIFT_Y = `${(((EMBLEM_CY - GLASS_CY) / 250) * 100).toFixed(3)}%`;
// Emblem handle points 53.5° below horizontal, wordmark handle 45° → rotate 8.5° at start.
const EMBLEM_ROTATE = 8.5;
const CENTER_SHIFT = `${(((980 - 272) / 2 / 980) * 100).toFixed(3)}%`; // X → container centre

// Clip right inset aligned to glass centre x: emblem centre 136.4 → home centre GLASS_CX.
const CLIP_EMBLEM = `${(((980 - EMBLEM_CX) / 980) * 100).toFixed(2)}%`;
const CLIP_HOME = `${(((980 - GLASS_CX) / 980) * 100).toFixed(2)}%`;

const RING_R = 69.25;
const RING_W = 15.5;
const HANDLE_W = 24;
const STROKE = 12.5;
const HANDLE = { x1: 649.5, y1: 176.7, x2: 702.5, y2: 229.7 };

function arc(r: number, from: number, to: number) {
  const p = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(GLASS_CX + r * Math.cos(a)).toFixed(2)} ${(GLASS_CY + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M ${p(from)} A ${r} ${r} 0 0 1 ${p(to)}`;
}

const GLINT_TOP = arc(50, -122, -72);
const GLINT_SIDE = arc(50, -50, -24);

export function LandingLogoMotion({
  progress,
  className,
}: LandingLogoMotionProps) {
  // Whole mark: emblem starts centred, slides back to its left-aligned home while letters pull out.
  const markX = useTransform(progress, [0.15, 0.75], [CENTER_SHIFT, "0%"]);

  // Glass: emblem slot on X → home slot on O.
  const glassX = useTransform(progress, [0.15, 0.6], [EMBLEM_SHIFT_X, "0%"]);
  const glassY = useTransform(progress, [0.15, 0.6], [EMBLEM_SHIFT_Y, "0%"]);
  const glassScale = useTransform(progress, [0.15, 0.6], [EMBLEM_SCALE, 1]);
  const glassRotate = useTransform(progress, [0.15, 0.6], [EMBLEM_ROTATE, 0]);

  // Letters pulled out from under the glass CENTRE (not its right edge): the rectangular clip edge
  // stays hidden under the round lens, so no letter corner pokes out above/below the ring.
  const lettersClipRight = useTransform(
    progress,
    [0.15, 0.6, 0.75],
    [CLIP_EMBLEM, CLIP_HOME, "0%"],
  );
  const lettersClip = useTransform(
    lettersClipRight,
    (v) => `inset(0 ${v} 0 0)`,
  );

  // Glow while pulling out: halo on the glass + amber bloom on freshly revealed letters.
  const glowOpacity = useTransform(
    progress,
    [0.1, 0.2, 0.65, 0.85],
    [0, 1, 1, 0],
  );
  // Glow ôm sát vòng kính + cán (drop-shadow theo hình), không dùng đốm radial phía sau.
  const glassGlow = useTransform(
    glowOpacity,
    (g) =>
      `drop-shadow(0 0 ${(6 * g).toFixed(1)}px rgba(251,191,36,${(0.75 * g).toFixed(2)})) drop-shadow(0 0 ${(16 * g).toFixed(1)}px rgba(245,158,11,${(0.35 * g).toFixed(2)}))`,
  );
  // Viền cắt màu nền chỉ cần ở trạng thái emblem (tách kính khỏi chữ X). Khi kính rời X thì thu về 0
  // và tắt hẳn: ở chữ O không có gì phải che, còn nền sau logo có ánh đèn nên viền màu nền hiện thành vòng đen.
  const cutStroke = useTransform(progress, [0.15, 0.25], [STROKE, 0]);
  const cutOpacity = useTransform(progress, [0.15, 0.25], [1, 0]);
  const ringCutWidth = useTransform(cutStroke, (v) => RING_W + v * 2);

  const lettersGlowStrength = useTransform(
    progress,
    [0.15, 0.3, 0.7, 0.9],
    [0, 1, 1, 0.25],
  );
  const lettersGlow = useTransform(
    lettersGlowStrength,
    (g) =>
      `drop-shadow(0 0 ${(10 * g).toFixed(1)}px rgba(245,158,11,${(0.6 * g).toFixed(2)}))`,
  );

  const coGiOpacity = useTransform(progress, [0.75, 0.95], [0, 1]);
  const coGiY = useTransform(progress, [0.75, 0.95], [14, 0]);

  return (
    <div
      className={`relative flex flex-col items-start select-none ${className || ""}`}
    >
      <motion.div
        style={{ x: markX }}
        className="relative w-[240px] sm:w-[280px] lg:w-[320px] aspect-[980/250] overflow-visible will-change-transform"
        role="img"
        aria-label="XPLORE"
      >
        {/* Layer 1: Yellow X */}
        <img
          src="/brand/logo_x_layer.png"
          alt=""
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          draggable={false}
        />

        {/* Layer 2: Letters P L R E, pulled out behind the glass */}
        {/* Glow filter lives on a wrapper OUTSIDE the clip, so the bloom is never cut square */}
        <motion.div
          style={{ filter: lettersGlow }}
          className="absolute inset-0 pointer-events-none"
        >
          <motion.img
            src="/brand/logo_letters_layer.png"
            alt=""
            style={{ clipPath: lettersClip }}
            className="w-full h-full object-contain"
            draggable={false}
          />
        </motion.div>

        {/* Layer 3: Magnifying glass (vector) with background-coloured cut-out stroke */}
        <motion.div
          // origin = glass ring centre so scaling keeps it locked on the X / O centre
          style={{
            x: glassX,
            y: glassY,
            scale: glassScale,
            rotate: glassRotate,
            originX: GLASS_CX / 980,
            originY: GLASS_CY / 250,
          }}
          className="absolute inset-0 w-full h-full pointer-events-none will-change-transform"
        >
          {/* Cut-out: ring only, wider, in page background colour (emblem mới: cán kính không có viền cắt) */}
          <motion.svg
            viewBox="0 0 980 250"
            style={{ opacity: cutOpacity }}
            className="absolute inset-0 w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <g stroke="var(--background)" fill="none" strokeLinecap="round">
              <motion.circle
                cx={GLASS_CX}
                cy={GLASS_CY}
                r={RING_R}
                fill="var(--background)"
                style={{ strokeWidth: ringCutWidth }}
              />
            </g>
          </motion.svg>
          {/* Glass, glow theo đúng hình kính */}
          <motion.svg
            viewBox="0 0 980 250"
            style={{ filter: glassGlow }}
            className="absolute inset-0 w-full h-full overflow-visible"
            aria-hidden="true"
          >
            <g stroke="#dbdbdb" fill="none" strokeLinecap="round">
              <line {...HANDLE} strokeWidth={HANDLE_W} />
              <circle
                cx={GLASS_CX}
                cy={GLASS_CY}
                r={RING_R}
                strokeWidth={RING_W}
              />
              <path d={GLINT_TOP} strokeWidth={8} />
              <path d={GLINT_SIDE} strokeWidth={8} />
            </g>
          </motion.svg>
        </motion.div>
      </motion.div>

      <motion.div
        style={{ opacity: coGiOpacity, y: coGiY }}
        className="mt-2.5 sm:mt-3 flex items-center will-change-transform"
      >
        <span className="text-xl sm:text-2xl lg:text-3xl font-black uppercase text-foreground tracking-tight font-sans whitespace-nowrap">
          Có Gì Đặc Biệt?
        </span>
      </motion.div>
    </div>
  );
}
