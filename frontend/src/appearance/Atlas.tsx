import { useEffect, useRef, useState } from "react";
import { useColorScheme } from "./ColorScheme";
import { atlasInk, random } from "./atlasInk";

// Only public section names affect the drawing. Never hash a slug or registration ID.
export function atlasSection(pathname: string) {
  switch (pathname.split("/")[1]) {
    case "":
      return 0;
    case "offers":
    case "karaoke":
    case "tandem":
      return 1;
    case "about":
    case "team":
      return 2;
    case "events":
    case "registrations":
      return 3;
    case "calendar":
      return 4;
    case "join":
    case "contact":
    case "suggest-event":
      return 5;
    case "admin":
      return 6;
    default:
      return 7;
  }
}

function grid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  top: number,
  section: number,
  night: boolean,
) {
  const narrow = width < 768;
  const shift = [0, 0.113, -0.1, 0.07, -0.065, 0.125, 0, -0.05][section];
  const center = (0.5 + shift) * width;
  const interval = (narrow ? 0.41 : 0.295) * width;
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  const levels = narrow ? [0.72, 0.24, 0.14, 0.24, 0.72] : [0.89, 0.51, 0.22, 0.51, 0.89];
  levels.forEach((v, i) =>
    gradient.addColorStop(i * 0.25, night ? `rgba(175,214,220,${v})` : `rgba(126,76,29,${v})`),
  );
  ctx.save();
  ctx.translate(0, -top);
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 0.85;
  ctx.globalAlpha = section === 6 ? 0.11 : night ? 0.285 : 0.245;
  ctx.beginPath();
  // Trace the same curves in document coordinates on both sides of each section boundary.
  for (let j = -2; j <= 2; j++) {
    const offset = (j - 0.48) * interval;
    for (let y = top - 16; y <= top + height + 16; y += 16) {
      const x = center + offset * (0.94 - 0.11 * Math.cos(y / 640 + shift * 5));
      if (y < top) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }
  const spacing = height * (0.61 + shift * 0.45);
  for (
    let y = height * (0.22 + shift) + Math.floor(top / spacing - 1) * spacing;
    y < top + height + 90;
    y += spacing
  ) {
    const bend = (narrow ? 44 : 90) * Math.cos(y / 910 + shift);
    ctx.moveTo(-2, y);
    ctx.quadraticCurveTo(center, y + bend, width + 2, y + bend * 0.07);
  }
  ctx.stroke();
  ctx.restore();
}

function paint(canvas: HTMLCanvasElement, section: number, index: number, night: boolean) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = Math.min(window.devicePixelRatio, 1.5, 3072 / width);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx || !width || !height) return;
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  grid(ctx, width, height, index * height, section, night);
  // Leave the hero's own geography and dense administration views clear.
  if (section === 6 || (section === 0 && index === 0) || typeof Path2D === "undefined") return;
  const mobile = width < 768;
  const seed = (section + 1) * 7919 + index * 104729;
  const rand = random(seed);
  const ink = atlasInk(ctx, seed, night, mobile);
  const scale = Math.min(1.12, Math.max(0.54, (width - 990) / 350)) * (0.86 + 0.14 * rand());
  const right = (section + index) % 2 === 0;
  const y = height * (0.34 + rand() * 0.32);
  const kind = (["ridge", "forest", "river", "stream"] as const)[
    (section + index + Math.floor(index / 4)) % 4
  ];

  if (index % 3 === 0 && !mobile) {
    ink.chartLines(width * (right ? 0.085 : 0.915), height * 0.48, Math.min(width * 0.28, 290), rand() * 0.5);
  }
  if (!night && (index + section) % 5 === 1)
    ink.stain(right ? -25 : width + 25, height * 0.79, 78 * scale, 0.05);

  if (!mobile || index % 3 !== 2) {
    ctx.save();
    ctx.translate(right ? width : 0, y);
    ctx.scale(right ? -scale : scale, scale);
    if (night) {
      if (kind === "forest") ink.isles();
      else ink.cape(kind === "river" ? 116 : 171, 243, section + index + 0.7);
    } else if (kind === "ridge") ink.range();
    else if (kind === "forest") ink.woods();
    else if (kind === "river") ink.valley();
    else {
      ctx.scale(-1, 1);
      ink.stream();
    }
    ctx.restore();
  }

  if (width >= 1200 && index % 6 === 1 + (section % 3)) {
    ctx.save();
    ctx.translate(right ? 84 : width - 84, height * 0.44);
    ink.cameo();
    ctx.restore();
  }
}

export function Atlas({ pathname }: { pathname: string }) {
  const { dark } = useColorScheme();
  const section = atlasSection(pathname);
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0, count: 0 });

  useEffect(() => {
    const layer = ref.current;
    if (!layer || typeof ResizeObserver === "undefined") return;
    const resize = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      const height = width < 768 ? 640 : 832;
      const count = Math.ceil(entry.contentRect.height / height);
      setSize((old) => (old.width === width && old.count === count ? old : { width, height, count }));
    });
    resize.observe(layer);
    return () => resize.disconnect();
  }, []);

  useEffect(() => {
    const layer = ref.current;
    if (!layer || !size.count || typeof IntersectionObserver === "undefined") return;
    // Keep only the viewport and a small look-ahead buffer rasterized, even on long lists.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const canvas = entry.target as HTMLCanvasElement;
          if (entry.isIntersecting) paint(canvas, section, Number(canvas.dataset.segment), dark);
          else canvas.width = canvas.height = 0;
        }
      },
      { rootMargin: "600px 0px" },
    );
    layer.querySelectorAll("canvas").forEach((canvas) => observer.observe(canvas));
    return () => observer.disconnect();
  }, [section, dark, size]);

  return (
    <div ref={ref} className="atlas" aria-hidden="true">
      {Array.from({ length: size.count }, (_, i) => (
        <canvas key={i} data-segment={i} width={0} height={0} style={{ height: size.height }} />
      ))}
    </div>
  );
}
