import { BASIC_SHAPES, basicShapeFor, type BasicShape } from './basicShapes';
import { iconById } from './registry';

/**
 * The stencil a card wears, in the card icon's own colour.
 *
 * This is the one place the two designs meet: the detailed card paints its icon in
 * `IconDef.color`, and the basic map paints the same colour into the device symbol, so
 * one card is one hue whichever design is on screen (a VPN gateway is mint in both, a
 * Docker host is Docker blue in both). The device class's own colour stays for the
 * legend, and for an id the registry has never heard of.
 */
export function stencilFor(iconId: string | undefined): BasicShape {
  const shape = BASIC_SHAPES[basicShapeFor(iconId)];
  const color = iconById(iconId).color;
  return color === shape.color ? shape : { ...shape, color };
}
