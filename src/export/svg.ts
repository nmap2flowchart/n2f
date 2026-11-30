import {
  nodeTitle,
  edgeArrow,
  edgeSides,
  type DiagramDesign,
  type DiagramDoc,
  type DiagramNode,
  type EdgePath,
  type EdgeSide,
} from '../doc/types';
import { buildScene, type Scene } from '../graph/scene';
import { HOP_H } from '../graph/layout';
import { iconById } from '../icons/registry';
import { stencilFor } from '../icons/stencil';
import { basicSymbolSize, sectionIconTop, sectionTitleBaseline, sectionTitleSize, nodeTitleSize, titleDetail } from '../doc/measure';
import { alphaOf, frameFill, inkOn, takesInk } from '../doc/paint';
import { openPorts } from '../model/types';
import { virtualPlatformOf } from '../model/device';
import { hexToRgba, levelForPort, type RiskPolicy } from '../doc/risk';
import { DEVICE_ROLE_TAGS, HIGH_VALUE_ROLES } from '../model/device';
import { vulnColor } from '../model/vulns';
import { escapeXml } from './text';


export type SvgExport = { svg: string; width: number; height: number };

const MARGIN = 36;
const MAX_BADGES = 2;

/** The printed palette, and the one a dark surface needs. */
export type SvgTheme = 'light' | 'dark';

const LIGHT = {
  page: '#ffffff',
  sectionFill: '#f6f8fb',
  sectionStroke: '#b6c1d1',
  sectionText: '#334155',
  sectionMuted: '#6b7a8f',
  card: '#ffffff',
  cardStroke: '#c3ccd9',
  title: '#111827',
  sub: '#5a6a7d',
  meta: '#6b7a8f',
  badgeFill: '#eef2f7',
  badgeText: '#334155',
  chipStroke: '#dde5ee',
  hopFill: '#eef2f7',
  hopStroke: '#b6c1d1',
  hopText: '#334155',
  originFill: '#1f2937',
  originStroke: '#0f172a',
  originText: '#f8fafc',
  originLabel: '#7fe6c4',
  originSub: '#9fb0c4',
  noteFill: '#fffbe6',
  noteStroke: '#e6d9a2',
  noteText: '#3b3a2f',
  route: '#8ba1b8',
  link: '#22b98c',
};

type Palette = typeof LIGHT;

/**
 * The dark set mirrors the app's own dark canvas, so a diagram looks the same in a
 * dark editor as it does there. Every colour a shape needs lives in both sets: the
 * icon tiles mix toward `page`, which is what keeps a hue built for white cards
 * from glowing on a dark one.
 */
const DARK: Palette = {
  page: '#0b1118',
  sectionFill: '#141c26',
  sectionStroke: '#2b3746',
  sectionText: '#c7d4e3',
  sectionMuted: '#8698ad',
  card: '#161f2a',
  cardStroke: '#33404f',
  title: '#e9f0f7',
  sub: '#a9b8c9',
  meta: '#8b9cb0',
  badgeFill: '#212c3a',
  badgeText: '#c7d4e3',
  chipStroke: '#33404f',
  hopFill: '#1a2432',
  hopStroke: '#33404f',
  hopText: '#c7d4e3',
  originFill: '#243040',
  originStroke: '#3c4d63',
  originText: '#f2f7fc',
  originLabel: '#7fe6c4',
  originSub: '#a2b6cc',
  noteFill: '#2a2618',
  noteStroke: '#4b4229',
  noteText: '#eee5c7',
  route: '#5d7691',
  link: '#2fd6a5',
};

const SANS = "'Inter', 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "'JetBrains Mono', Consolas, 'Courier New', monospace";

const esc = escapeXml;

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * The background and the inks a node is drawn with. Without a `fill` the palette's
 * own card colours apply, which is what keeps a diagram that never chose a colour
 * looking exactly as it did; with one, the text follows the fill so a navy card is
 * still readable. `opacity` is the fill's own fade: absent means solid, so a diagram
 * that never touched the slider writes exactly the attributes it always did.
 */
function nodePaint(
  node: DiagramNode,
  base: { fill: string; title: string; sub: string; meta: string },
): { fill: string; title: string; sub: string; meta: string; opacity?: number } {
  if (!node.fill) return base;
  const alpha = alphaOf(node.fillAlpha);
  const opacity = alpha < 1 ? alpha : undefined;
  // A faded fill reads as the surface under it, so the theme's inks stay readable.
  if (!takesInk(node.fillAlpha)) return { ...base, fill: node.fill, opacity };
  const main = inkOn(node.fill);
  return { fill: node.fill, opacity, title: main, sub: hexToRgba(main, 0.78), meta: hexToRgba(main, 0.66) };
}

/** A frame's wash, faded by the frame's own alpha as well as its tint. */
function framePaint(fill: string, alpha: number | undefined): string {
  return frameFill(fill, 0.22 * alphaOf(alpha));
}

/** The alpha of a node's accent, for the stroke or the stripe that carries it. */
function accentFade(node: DiagramNode): number | undefined {
  if (!node.accent) return undefined;
  const alpha = alphaOf(node.accentAlpha);
  return alpha < 1 ? alpha : undefined;
}

/** Where a line attaches to a card, given the side it was drawn to. */
function edgePoint(box: { x: number; y: number; w: number; h: number }, side: EdgeSide): { x: number; y: number } {
  if (side === 'l') return { x: box.x, y: box.y + box.h / 2 };
  if (side === 'r') return { x: box.x + box.w, y: box.y + box.h / 2 };
  if (side === 't') return { x: box.x + box.w / 2, y: box.y };
  return { x: box.x + box.w / 2, y: box.y + box.h };
}

/** A filled triangle at (x, y), pointing away from (fromX, fromY). */
function arrowHead(x: number, y: number, fromX: number, fromY: number, color: string): string {
  const angle = (Math.atan2(y - fromY, x - fromX) * 180) / Math.PI;
  const size = 7.5;
  return `<path d="M 0 0 L ${-size} ${-size * 0.52} L ${-size} ${size * 0.52} Z" fill="${color}" transform="translate(${round(
    x,
  )} ${round(y)}) rotate(${round(angle)})"/>`;
}

function edgeDraw(path: EdgePath, x1: number, y1: number, x2: number, y2: number, bend: number): string {
  if (path === 'straight') return `M ${round(x1)} ${round(y1)} L ${round(x2)} ${round(y2)}`;
  if (path === 'curve') {
    // Bow toward the target. A fixed positive bend points the control points away from
    // the cards when the line runs right to left, which throws the curve outside the
    // page and clips it – the diagram then "leaves the screen".
    const dir = x2 >= x1 ? 1 : -1;
    return `M ${round(x1)} ${round(y1)} C ${round(x1 + dir * bend)} ${round(y1)}, ${round(
      x2 - dir * bend,
    )} ${round(y2)}, ${round(x2)} ${round(y2)}`;
  }
  const mid = (x1 + x2) / 2;
  if (path === 'step') return `M ${round(x1)} ${round(y1)} H ${round(mid)} V ${round(y2)} H ${round(x2)}`;
  const r = Math.min(14, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2);
  const dir = y2 >= y1 ? 1 : -1;
  return [
    `M ${round(x1)} ${round(y1)}`,
    `H ${round(mid - r)}`,
    `Q ${round(mid)} ${round(y1)} ${round(mid)} ${round(y1 + dir * r)}`,
    `V ${round(y2 - dir * r)}`,
    `Q ${round(mid)} ${round(y2)} ${round(mid + r)} ${round(y2)}`,
    `H ${round(x2)}`,
  ].join(' ');
}

function tint(hex: string, amount: number, target = '#ffffff'): string {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.replace(/./g, (c) => c + c) : value.padEnd(6, '0');
  const base = target.replace('#', '').padEnd(6, '0');
  const mix = (at: number) => {
    const n = Number.parseInt(full.slice(at, at + 2), 16);
    const t = Number.parseInt(base.slice(at, at + 2), 16);
    return Math.round(n + (t - n) * amount)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${mix(0)}${mix(2)}${mix(4)}`;
}

function textWidth(text: string, size: number, mono: boolean): number {
  return text.length * size * (mono ? 0.6 : 0.53);
}

function fit(text: string, maxWidth: number, size: number, mono: boolean): string {
  if (textWidth(text, size, mono) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && textWidth(`${cut}…`, size, mono) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function wrap(text: string, maxWidth: number, size: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size, false) > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) return lines;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

type TextOpts = {
  x: number;
  y: number;
  text: string;
  size: number;
  color: string;
  mono?: boolean;
  bold?: boolean;
  anchor?: 'start' | 'middle' | 'end';
};

function text({ x, y, text: value, size, color, mono, bold, anchor }: TextOpts): string {
  const family = mono ? MONO : SANS;
  const weight = bold ? ' font-weight="600"' : '';
  const align = anchor ? ` text-anchor="${anchor}"` : '';
  return `<text x="${round(x)}" y="${round(y)}" font-family="${family}" font-size="${size}"${weight}${align} fill="${color}">${esc(
    value,
  )}</text>`;
}

function rect(
  x: number,
  y: number,
  w: number,
  h: number,
  {
    fill,
    stroke,
    sw = 1,
    rx = 0,
    dash,
    opacity,
    strokeOpacity,
  }: {
    fill?: string;
    stroke?: string;
    sw?: number;
    rx?: number;
    dash?: string;
    opacity?: number;
    strokeOpacity?: number;
  },
): string {
  const paint = [
    fill ? `fill="${fill}"` : 'fill="none"',
    fill && opacity !== undefined ? `fill-opacity="${round(opacity)}"` : '',
    stroke ? `stroke="${stroke}" stroke-width="${sw}"` : '',
    stroke && strokeOpacity !== undefined ? `stroke-opacity="${round(strokeOpacity)}"` : '',
    rx ? `rx="${rx}"` : '',
    dash ? `stroke-dasharray="${dash}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" ${paint}/>`;
}

function iconMarkup(id: string | undefined, x: number, y: number, size: number, ink: Palette, dark: boolean): string {
  const def = iconById(id);
  if (def.logo) {
    const scale = size / 24;
    return `<g transform="translate(${round(x)} ${round(y)}) scale(${round(scale)})"><path d="${def.logo}" fill="${def.color}"/></g>`;
  }
  const mark = def.mark ?? def.label.slice(0, 2).toUpperCase();
  return [
    rect(x, y, size, size, {
      fill: tint(def.color, 0.86, ink.page),
      stroke: tint(def.color, 0.55, ink.page),
      rx: size * 0.24,
    }),
    text({
      x: x + size / 2,
      y: y + size * 0.68,
      text: mark,
      size: size * 0.44,
      // On a dark tile the initials have to lift toward white, not sink toward it.
      color: dark ? tint(def.color, 0.5) : tint(def.color, 0.35),
      mono: true,
      bold: true,
      anchor: 'middle',
    }),
  ].join('');
}

/**
 * A device stencil, drawn from the same parts the canvas renders. The stroke width
 * lives in the 24-unit viewBox, so a symbol scaled up keeps the proportions the
 * basic design shows on screen. The colour is the card icon's own, so the printed map
 * and the detailed card agree about what device this is.
 */
function shapeMarkup(id: string | undefined, x: number, y: number, size: number): string {
  const shape = stencilFor(id);
  const scale = size / 24;
  const parts = shape.parts
    .map((part) => {
      switch (part.kind) {
        case 'rect':
          return `<rect x="${part.x}" y="${part.y}" width="${part.w}" height="${part.h}"${
            part.rx ? ` rx="${part.rx}"` : ''
          }/>`;
        case 'circle':
          return `<circle cx="${part.cx}" cy="${part.cy}" r="${part.r}"/>`;
        case 'ellipse':
          return `<ellipse cx="${part.cx}" cy="${part.cy}" rx="${part.rx}" ry="${part.ry}"/>`;
        default:
          return `<path d="${part.d}"/>`;
      }
    })
    .join('');
  return `<g transform="translate(${round(x)} ${round(y)}) scale(${round(scale * 100) / 100})" fill="none" stroke="${
    shape.color
  }" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${parts}</g>`;
}

/**
 * The basic design: the same boxes in the same places, drawn as a network map. Each
 * card wears its device stencil – a router, a switch, a workstation – over its
 * address, risk still owns the outline because it is a finding rather than
 * decoration, and the port count survives on a card with no hostname to show.
 */
function basicSvg(
  doc: DiagramDoc,
  scene: Scene,
  ink: Palette,
  page: { width: number; height: number; shiftX: number; shiftY: number },
): SvgExport {
  const { width, height, shiftX, shiftY } = page;
  const body: string[] = [];

  for (const section of scene.sections) {
    const b = section.box;
    const stroke = section.node.accent ?? ink.sectionStroke;
    const titleSize = sectionTitleSize(section.node);
    const symbol = Math.round(titleSize * 1.15);
    body.push(
      rect(b.x, b.y, b.w, b.h, {
        ...(section.node.fill ? { fill: framePaint(section.node.fill, section.node.fillAlpha) } : {}),
        stroke,
        strokeOpacity: accentFade(section.node),
        sw: 1,
        rx: 8,
      }),
    );
    body.push(shapeMarkup(section.node.icon ?? 'server', b.x + 12, b.y + sectionIconTop(section.node, symbol), symbol));
    const titleX = b.x + 12 + symbol + 8;
    body.push(
      text({
        x: titleX,
        y: b.y + sectionTitleBaseline(section.node),
        text: fit(nodeTitle(section.node), b.w - (titleX - b.x) - 12, titleSize, true),
        size: titleSize,
        color: ink.sectionText,
        mono: true,
        bold: true,
      }),
    );
  }

  for (const { edge, source, target, line, path } of scene.edges) {
    const sides = edgeSides(edge);
    const start = edgePoint(source.box, sides.from);
    const end = edgePoint(target.box, sides.to);
    const vertical = sides.from === 't' || sides.from === 'b';
    const bend = Math.max(40, (vertical ? Math.abs(end.y - start.y) : Math.abs(end.x - start.x)) * 0.45);
    const dash = line === 'solid' ? '' : line === 'dashed' ? '7 5' : '1.6 4.4';
    const stroke = edge.kind === 'route' ? ink.route : ink.link;
    body.push(
      `<path d="${edgeDraw(vertical ? (path === 'curve' ? 'straight' : path) : path, start.x, start.y, end.x, end.y, bend)}" fill="none" stroke="${stroke}" stroke-width="1"${
        dash ? ` stroke-dasharray="${dash}"` : ''
      }/>`,
    );
    const arrow = edgeArrow(edge);
    if (arrow === 'target' || arrow === 'both') body.push(arrowHead(end.x, end.y, start.x, start.y, stroke));
    if (arrow === 'source' || arrow === 'both') body.push(arrowHead(start.x, start.y, end.x, end.y, stroke));
    if (edge.label) {
      body.push(
        text({
          x: (start.x + end.x) / 2,
          y: (start.y + end.y) / 2 - 6,
          text: edge.label,
          size: 9,
          color: ink.meta,
          anchor: 'middle',
        }),
      );
    }
  }

  for (const item of scene.cards) {
    const node = item.node;
    const b = item.box;

    if (node.kind === 'host') {
      const open = node.host ? openPorts(node.host) : [];
      const stroke = item.risk?.color ?? node.accent ?? ink.cardStroke;
      const titleSize = nodeTitleSize(node);
      const compact = titleDetail(node) === 'compact';
      const subtitle =
        node.subtitle ?? node.host?.hostnames.find((name) => name.trim()) ?? node.host?.mac ?? '';
      const second = compact
        ? ''
        : subtitle ||
          (node.host
            ? open.length === 0
              ? 'no open ports'
              : `${open.length} open port${open.length === 1 ? '' : 's'}`
            : '');
      const paint = nodePaint(node, { fill: ink.card, title: ink.title, sub: ink.sub, meta: ink.meta });
      body.push(
        rect(b.x, b.y, b.w, b.h, {
          fill: paint.fill,
          opacity: paint.opacity,
          stroke,
          strokeOpacity: item.risk ? undefined : accentFade(node),
          sw: item.risk ? 1.6 : 1,
          rx: 6,
        }),
      );
      // Symbol over address: the card reads as a device first, a record second. The
      // block is centred as a whole, so a card with a second line does not sag – and
      // the symbol gives way as the title grows, exactly as it does on the canvas.
      const symbol = basicSymbolSize(node, b.h);
      const lineHeight = Math.round(titleSize * 1.15);
      const block = (symbol > 0 ? symbol + 3 : 0) + lineHeight + (second ? 13 : 0);
      const top = Math.round(b.y + (b.h - block) / 2);
      if (symbol > 0) body.push(shapeMarkup(node.icon, b.x + (b.w - symbol) / 2, top, symbol));
      const titleY = top + (symbol > 0 ? symbol + 3 : 0) + Math.round(titleSize * 0.92);
      body.push(
        text({
          x: b.x + b.w / 2,
          y: titleY,
          text: fit(nodeTitle(node), b.w - 20, titleSize, true),
          size: titleSize,
          color: paint.title,
          mono: true,
          bold: true,
          anchor: 'middle',
        }),
      );
      if (second) {
        body.push(
          text({
            x: b.x + b.w / 2,
            y: titleY + 13,
            text: fit(second, b.w - 20, 9.5, false),
            size: 9.5,
            color: paint.sub,
            anchor: 'middle',
          }),
        );
      }
      continue;
    }

    if (node.kind === 'note') {
      const titleSize = nodeTitleSize(node);
      const baseline = b.y + 10 + titleSize;
      const paint = nodePaint(node, { fill: ink.card, title: ink.noteText, sub: ink.noteText, meta: ink.noteText });
      body.push(
        rect(b.x, b.y, b.w, b.h, {
          fill: paint.fill,
          opacity: paint.opacity,
          stroke: node.accent ?? ink.noteStroke,
          strokeOpacity: accentFade(node),
          sw: 1,
          rx: 6,
          dash: '5 4',
        }),
      );
      body.push(
        text({ x: b.x + 10, y: baseline, text: fit(nodeTitle(node), b.w - 20, titleSize, false), size: titleSize, color: paint.title, bold: true }),
      );
      const bodyTop = baseline + 15;
      const lines = wrap(node.notes ?? '', b.w - 20, 9.5, Math.max(1, Math.floor((b.y + b.h - 8 - bodyTop) / 13)));
      lines.forEach((line, index) => {
        body.push(text({ x: b.x + 10, y: bodyTop + index * 13, text: line, size: 9.5, color: paint.sub }));
      });
      continue;
    }

    const stroke = node.accent ?? (node.kind === 'hop' ? ink.hopStroke : ink.originStroke);
    const titleSize = nodeTitleSize(node);
    const compact = titleDetail(node) === 'compact';
    const symbol = compact ? 0 : node.kind === 'hop' ? 16 : 20;
    const paint = nodePaint(node, { fill: ink.card, title: ink.title, sub: ink.sub, meta: ink.meta });
    body.push(
      rect(b.x, b.y, b.w, b.h, {
        fill: paint.fill,
        opacity: paint.opacity,
        stroke,
        strokeOpacity: accentFade(node),
        sw: 1,
        rx: node.kind === 'hop' ? b.h / 2 : 6,
      }),
    );
    if (symbol > 0) {
      body.push(shapeMarkup(node.icon ?? (node.kind === 'hop' ? 'router' : 'cloud'), b.x + 10, b.y + b.h / 2 - symbol / 2, symbol));
    }
    // A scan origin carries the command it was pointed with, which is the one thing
    // about it a reader cannot infer from the cards around it.
    const detail = node.kind === 'origin' && !compact ? (node.address ?? node.notes ?? '') : '';
    const textX = b.x + 12 + symbol + (symbol > 0 ? 6 : 0);
    const room = b.w - (textX - b.x) - 10;
    body.push(
      text({
        x: textX,
        y: b.y + b.h / 2 + (detail ? -1 : titleSize * 0.36),
        text: fit(nodeTitle(node), room, titleSize, true),
        size: titleSize,
        color: paint.title,
        mono: true,
      }),
    );
    if (detail) {
      body.push(text({ x: textX, y: b.y + b.h / 2 + 12, text: fit(detail, room, 9, true), size: 9, color: paint.sub }));
    }
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width)}" height="${Math.round(
      height,
    )}" viewBox="0 0 ${round(width)} ${round(height)}">`,
    `<title>${esc(doc.fileName)}</title>`,
    rect(0, 0, width, height, { fill: ink.page }),
    `<g transform="translate(${round(shiftX)} ${round(shiftY)})">`,
    ...body,
    '</g>',
    '</svg>',
  ].join('\n');

  return { svg, width, height };
}

/**
 * The picture. `theme` picks the palette: `light` is the printed export, `dark` the
 * same drawing on a dark page, which is what the VS Code preview asks for.
 * `design` picks how much detail is drawn: `basic` is the plain network diagram the
 * design toggle shows, with the same geometry and the same scope.
 */
export function toSvg(
  doc: DiagramDoc,
  riskPolicy: RiskPolicy,
  theme: SvgTheme = 'light',
  design: DiagramDesign = 'detailed',
): SvgExport {
  const scene = buildScene(doc, riskPolicy);
  const ink = theme === 'dark' ? DARK : LIGHT;
  const dark = theme === 'dark';
  const icon = (id: string | undefined, x: number, y: number, size: number) => iconMarkup(id, x, y, size, ink, dark);
  // Cards can sit left of or above the origin – a cycle in the code layout puts them
  // there, and so does dragging on the canvas. The page has to follow the scene
  // bounds, or that part of the diagram is drawn outside the picture and clipped.
  const width = Math.max(320, scene.bounds.w + MARGIN * 2);
  const height = Math.max(200, scene.bounds.h + MARGIN * 2);
  const shiftX = MARGIN - scene.bounds.x;
  const shiftY = MARGIN - scene.bounds.y;

  if (design === 'basic') return basicSvg(doc, scene, ink, { width, height, shiftX, shiftY });

  const body: string[] = [];

  for (const section of scene.sections) {
    const b = section.box;
    const count = section.children.length;
    const accent = section.node.accent ?? ink.sectionStroke;
    const titleSize = sectionTitleSize(section.node);
    const baseline = b.y + sectionTitleBaseline(section.node);
    const titleWidth = b.w - 140;
    body.push(
      rect(b.x, b.y, b.w, b.h, {
        fill: section.node.fill ? framePaint(section.node.fill, section.node.fillAlpha) : ink.sectionFill,
        stroke: accent,
        strokeOpacity: accentFade(section.node),
        sw: 1.4,
        rx: 16,
        dash: '7 6',
      }),
    );
    body.push(icon(section.node.icon ?? 'server', b.x + 14, b.y + sectionIconTop(section.node, 16), 16));
    body.push(
      text({
        x: b.x + 38,
        y: baseline,
        text: fit(nodeTitle(section.node), titleWidth, titleSize, false),
        size: titleSize,
        color: ink.sectionText,
        mono: true,
        bold: true,
      }),
    );
    body.push(
      text({
        x: b.x + 38 + textWidth(fit(nodeTitle(section.node), titleWidth, titleSize, true), titleSize, true) + 10,
        y: baseline,
        text: `${count} nodes`,
        size: 9.5,
        color: ink.sectionMuted,
      }),
    );
  }

  for (const { edge, source, target, line, path } of scene.edges) {
    const a = source.box;
    const b = target.box;
    const sides = edgeSides(edge);
    const start = edgePoint(a, sides.from);
    const end = edgePoint(b, sides.to);
    const x1 = start.x;
    const y1 = start.y;
    const x2 = end.x;
    const y2 = end.y;
    const vertical = sides.from === 't' || sides.from === 'b';
    const bend = Math.max(40, (vertical ? Math.abs(y2 - y1) : Math.abs(x2 - x1)) * 0.45);
    const dash = line === 'solid' ? '' : line === 'dashed' ? '9 5' : '1.8 4.6';
    const stroke = edge.kind === 'route' ? ink.route : ink.link;
    const sw = edge.kind === 'route' ? 1.4 : 2;
    body.push(
      `<path d="${edgeDraw(vertical ? (path === 'curve' ? 'straight' : path) : path, x1, y1, x2, y2, bend)}" fill="none" stroke="${stroke}" stroke-width="${sw}"${
        dash ? ` stroke-dasharray="${dash}"` : ''
      }/>`,
    );
    const arrow = edgeArrow(edge);
    if (arrow === 'target' || arrow === 'both') body.push(arrowHead(x2, y2, x1, y1, stroke));
    if (arrow === 'source' || arrow === 'both') body.push(arrowHead(x1, y1, x2, y2, stroke));
    if (edge.label) {
      body.push(
        text({
          x: (x1 + x2) / 2,
          y: (y1 + y2) / 2 - 6,
          text: edge.label,
          size: 9.5,
          color: ink.meta,
          anchor: 'middle',
        }),
      );
    }
  }

  for (const item of scene.cards) {
    const node = item.node;
    const b = item.box;

    if (node.kind === 'host') {
      const host = node.host;
      const open = host ? openPorts(host) : [];
      const risk = item.risk;
      const stroke = risk?.color ?? node.accent ?? ink.cardStroke;
      const titleSize = nodeTitleSize(node);
      const compact = titleDetail(node) === 'compact';
      const paint = nodePaint(node, { fill: ink.card, title: ink.title, sub: ink.sub, meta: ink.meta });
      body.push(
        rect(b.x, b.y, b.w, b.h, {
          fill: paint.fill,
          opacity: paint.opacity,
          stroke,
          strokeOpacity: risk ? undefined : accentFade(node),
          sw: risk ? 1.6 : 1,
          rx: 11,
        }),
      );
      // A risk level owns the stroke, so keep the hand-picked accent visible as a stripe.
      if (risk && node.accent) {
        const inset = b.h * 0.18;
        body.push(
          rect(b.x + 3, b.y + inset, 4, b.h - inset * 2, { fill: node.accent, opacity: accentFade(node), rx: 3 }),
        );
      }

      if (compact) {
        // The title is the card: it sits in the middle, the way the canvas draws it.
        const iconSize = Math.min(20, Math.round(titleSize * 0.9));
        const titleX = b.x + 11 + iconSize + 8;
        body.push(icon(node.icon, b.x + 11, b.y + (b.h - iconSize) / 2, iconSize));
        body.push(
          text({
            x: titleX,
            y: b.y + b.h / 2 + titleSize * 0.36,
            text: fit(nodeTitle(node), b.x + b.w - titleX - 11, titleSize, true),
            size: titleSize,
            color: paint.title,
            mono: true,
            bold: true,
          }),
        );
        if (risk) {
          body.push(`<circle cx="${round(b.x + b.w - 15)}" cy="${round(b.y + 15)}" r="3.4" fill="${risk.color}"/>`);
        }
        continue;
      }

      body.push(icon(node.icon, b.x + 11, b.y + 10, 20));

      const title = fit(nodeTitle(node), b.w - 70, titleSize, true);
      body.push(text({ x: b.x + 39, y: b.y + 23, text: title, size: titleSize, color: paint.title, mono: true, bold: true }));
      const subtitle = node.subtitle ?? host?.hostnames.find((name) => name.trim()) ?? host?.mac ?? '';
      if (subtitle) {
        body.push(
          text({ x: b.x + 39, y: b.y + 34, text: fit(subtitle, b.w - 60, 9, false), size: 9, color: paint.sub }),
        );
      }
      if (risk) {
        body.push(`<circle cx="${round(b.x + b.w - 15)}" cy="${round(b.y + 15)}" r="3.4" fill="${risk.color}"/>`);
      }

      // The role and any findings sit on the subtitle line, right-aligned, so they
      // never take a port badge's place in the chip row below.
      const flags = [
        item.role && HIGH_VALUE_ROLES.has(item.role) ? DEVICE_ROLE_TAGS[item.role] : null,
        item.worstVuln ? `CVE ${item.vulns.length}` : null,
      ].filter((flag): flag is string => Boolean(flag));
      if (flags.length > 0) {
        const label = flags.join(' · ');
        body.push(
          text({
            x: round(b.x + b.w - 11 - textWidth(label, 8, true)),
            y: b.y + 34,
            text: label,
            size: 8,
            color: item.worstVuln ? vulnColor(item.worstVuln.severity) : paint.sub,
            mono: true,
          }),
        );
      }

      const meta = host
        ? `${open.length === 0 ? 'no open ports' : `${open.length} open`}${
            host.os[0] ? ` · ${host.os[0].name.split(' ').slice(0, 2).join(' ')}` : ''
          }`
        : (node.notes?.split('\n')[0] ?? 'custom node');
      body.push(text({ x: b.x + 11, y: b.y + 51, text: fit(meta, b.w - 22, 9.5, false), size: 9.5, color: paint.meta }));

      const shownPorts = open.slice(0, open.length > MAX_BADGES ? MAX_BADGES - 1 : MAX_BADGES);
      const overflow = open.length - shownPorts.length;
      let cursor = b.x + 11;
      const chipY = b.y + b.h - 26;
      const chip = (label: string, color?: string) => {
        const labelWidth = textWidth(label, 8.5, true);
        const w = labelWidth + 12;
        if (cursor + w > b.x + b.w - 10) return;
        // On a painted card the chip takes the card's ink: a risk colour can be the
        // same hue as the fill and vanish into it.
        const tint = color ? hexToRgba(color, 0.16) : node.fill ? hexToRgba(paint.title, 0.12) : ink.badgeFill;
        const edge = color ? hexToRgba(color, 0.45) : node.fill ? hexToRgba(paint.title, 0.32) : ink.chipStroke;
        body.push(rect(cursor, chipY, w, 17, { fill: tint, stroke: edge, rx: 5 }));
        body.push(
          text({
            x: cursor + 6,
            y: chipY + 12,
            text: label,
            size: 8.5,
            color: color ?? (node.fill ? paint.title : ink.badgeText),
            mono: true,
          }),
        );
        cursor += w + 6;
      };
      for (const port of shownPorts) {
        chip(
          `${port.port}${port.service ? ` ${port.service}` : ''}`,
          node.fill ? undefined : levelForPort(port.port, riskPolicy)?.color,
        );
      }
      if (overflow > 0) chip(`+${overflow}`, undefined);
      if (virtualPlatformOf(host)) chip('VM', undefined);
      continue;
    }

    if (node.kind === 'note') {
      const titleSize = nodeTitleSize(node);
      const baseline = b.y + 10 + titleSize;
      const bodyTop = baseline + 19;
      const paint = nodePaint(node, { fill: ink.noteFill, title: ink.noteText, sub: ink.noteText, meta: ink.noteText });
      body.push(
        rect(b.x, b.y, b.w, b.h, {
          fill: paint.fill,
          opacity: paint.opacity,
          stroke: node.accent ?? ink.noteStroke,
          strokeOpacity: accentFade(node),
          sw: 1,
          rx: 10,
        }),
      );
      body.push(icon(node.icon ?? 'iot', b.x + 10, b.y + 10, 14));
      body.push(
        text({
          x: b.x + 30,
          y: baseline,
          text: fit(nodeTitle(node), b.w - 44, titleSize, false),
          size: titleSize,
          color: paint.title,
          bold: true,
        }),
      );
      // The body starts below the title, wherever that now ends.
      const lines = wrap(node.notes ?? '', b.w - 22, 9.5, Math.max(1, Math.floor((b.y + b.h - 8 - bodyTop) / 13)));
      lines.forEach((line, index) => {
        body.push(text({ x: b.x + 11, y: bodyTop + index * 13, text: line, size: 9.5, color: paint.sub }));
      });
      continue;
    }

    if (node.kind === 'hop') {
      const titleSize = nodeTitleSize(node);
      const compact = titleDetail(node) === 'compact';
      const paint = nodePaint(node, { fill: ink.hopFill, title: ink.hopText, sub: ink.sectionMuted, meta: ink.sectionMuted });
      body.push(
        rect(b.x, b.y, b.w, b.h, {
          fill: paint.fill,
          opacity: paint.opacity,
          stroke: node.accent ?? ink.hopStroke,
          strokeOpacity: accentFade(node),
          sw: 1,
          rx: HOP_H / 2,
        }),
      );
      body.push(icon(node.icon ?? 'router', b.x + 12, b.y + (HOP_H - 15) / 2, 15));
      if (!compact) {
        body.push(text({ x: b.x + 33, y: b.y + 20, text: `hop ${node.depth ?? 1}`, size: 8, color: paint.sub }));
      }
      body.push(
        text({
          x: b.x + 33,
          y: compact ? b.y + b.h / 2 + titleSize * 0.36 : b.y + 33,
          text: fit(nodeTitle(node), b.w - 44, titleSize, true),
          size: titleSize,
          color: paint.title,
          mono: true,
        }),
      );
      if (!compact && node.subtitle) {
        body.push(text({ x: b.x + 33, y: b.y + 44, text: fit(node.subtitle, b.w - 44, 7.5, false), size: 7.5, color: paint.sub }));
      }
      continue;
    }

    const titleSize = nodeTitleSize(node);
    const compact = titleDetail(node) === 'compact';
    const paint = nodePaint(node, {
      fill: ink.originFill,
      title: ink.originText,
      sub: ink.originSub,
      meta: ink.originSub,
    });
    body.push(
      rect(b.x, b.y, b.w, b.h, {
        fill: paint.fill,
        opacity: paint.opacity,
        stroke: node.accent ?? ink.originStroke,
        strokeOpacity: accentFade(node),
        sw: 1.2,
        rx: 12,
      }),
    );
    body.push(icon(node.icon ?? 'cloud', b.x + 12, b.y + (compact ? b.h / 2 - 8 : 12), 16));
    body.push(
      text({
        x: b.x + 34,
        y: compact ? b.y + b.h / 2 + titleSize * 0.36 : b.y + 22,
        text: fit(nodeTitle(node).toUpperCase(), b.w - 46, titleSize, false),
        size: titleSize,
        color: node.fill ? paint.title : ink.originLabel,
        bold: true,
      }),
    );
    if (!compact) {
      body.push(
        text({
          x: b.x + 12,
          y: b.y + 40,
          text: fit(node.address ?? node.notes ?? 'imported scan', b.w - 24, 9.5, true),
          size: 9.5,
          color: paint.title,
          mono: true,
        }),
      );
      body.push(text({ x: b.x + 12, y: b.y + 56, text: node.subtitle ?? '', size: 9, color: paint.sub }));
    }
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(width)}" height="${Math.round(
      height,
    )}" viewBox="0 0 ${round(width)} ${round(height)}">`,
    `<title>${esc(doc.fileName)}</title>`,
    rect(0, 0, width, height, { fill: ink.page }),
    `<g transform="translate(${round(shiftX)} ${round(shiftY)})">`,
    ...body,
    '</g>',
    '</svg>',
  ].join('\n');

  return { svg, width, height };
}
