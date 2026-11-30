import { stencilFor } from './stencil';
import type { BasicShapePart } from './basicShapes';

/**
 * The basic design's device symbol. The shapes come from `basicShapes.ts` so the
 * canvas and the SVG export draw the same stencil, not two drawings of one idea, and
 * the colour comes from `stencilFor` so the symbol matches the detailed card's icon.
 */
export function BasicShape({ id, size = 32 }: { id?: string; size?: number }) {
  const shape = stencilFor(id);
  return (
    <svg
      className="basic-shape"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={shape.color}
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-shape={shape.id}
      aria-hidden="true"
    >
      {shape.parts.map((part, index) => renderPart(part, index))}
    </svg>
  );
}

function renderPart(part: BasicShapePart, index: number) {
  switch (part.kind) {
    case 'rect':
      return <rect key={index} x={part.x} y={part.y} width={part.w} height={part.h} rx={part.rx} />;
    case 'circle':
      return <circle key={index} cx={part.cx} cy={part.cy} r={part.r} />;
    case 'ellipse':
      return <ellipse key={index} cx={part.cx} cy={part.cy} rx={part.rx} ry={part.ry} />;
    default:
      return <path key={index} d={part.d} />;
  }
}
