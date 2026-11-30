/**
 * The device symbols the basic design draws. A network map reads as one because a
 * router looks like a router and a workstation like a workstation, not because the
 * box around it is smaller – so the basic design paints a stencil shape instead of
 * the detailed card's icon, ports and tags.
 *
 * This module is pure: the canvas renders these parts as React and the SVG export
 * writes them out as markup, which is what keeps the picture on screen and the
 * picture in a printed PDF the same drawing.
 */

export type BasicShapePart =
  | { kind: 'path'; d: string }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; rx?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number };

export type BasicShapeId =
  | 'router'
  | 'switch'
  | 'accessPoint'
  | 'firewall'
  | 'shield'
  | 'server'
  | 'desktop'
  | 'laptop'
  | 'nas'
  | 'database'
  | 'hypervisor'
  | 'container'
  | 'printer'
  | 'camera'
  | 'phone'
  | 'iot'
  | 'cloud'
  | 'unknown';

export type BasicShape = {
  id: BasicShapeId;
  /** Drawn on the card's hover title and used as the symbol's accessible name. */
  label: string;
  /**
   * The device class's own hue. A card does not use this: it wears its icon's colour
   * (see `stencilFor`), so both designs paint one card in one hue. This is what the
   * legend and any id the registry does not know fall back to.
   */
  color: string;
  parts: BasicShapePart[];
};

export const BASIC_SHAPES: Record<BasicShapeId, BasicShape> = {
  router: {
    id: 'router',
    label: 'router',
    color: '#5fb0ff',
    parts: [
      { kind: 'rect', x: 3, y: 12, w: 18, h: 7, rx: 2 },
      { kind: 'path', d: 'M7 15.5h.01M11 15.5h.01' },
      { kind: 'path', d: 'M12 12V8M8.5 5.5 12 2l3.5 3.5' },
    ],
  },
  switch: {
    id: 'switch',
    label: 'switch',
    color: '#5fb0ff',
    parts: [
      { kind: 'rect', x: 3, y: 8, w: 18, h: 8, rx: 2 },
      { kind: 'path', d: 'M7 12h2M11 12h2M15 12h2' },
      { kind: 'path', d: 'M6 16v3' },
    ],
  },
  accessPoint: {
    id: 'accessPoint',
    label: 'access point',
    color: '#5fb0ff',
    parts: [
      { kind: 'circle', cx: 12, cy: 17.6, r: 1.6 },
      { kind: 'path', d: 'M8.4 14.2a5.2 5.2 0 0 1 7.2 0' },
      { kind: 'path', d: 'M5.6 11.2a9.2 9.2 0 0 1 12.8 0' },
      { kind: 'path', d: 'M2.8 8.2a13.2 13.2 0 0 1 18.4 0' },
    ],
  },
  firewall: {
    id: 'firewall',
    label: 'firewall',
    color: '#ff8f6b',
    parts: [
      { kind: 'rect', x: 3, y: 5, w: 18, h: 14, rx: 1.6 },
      { kind: 'path', d: 'M3 9.6h18M3 14.4h18M9 5v4.6M15 9.6v4.8M9 14.4V19' },
    ],
  },
  // A VPN gateway is a security device, and the detailed design draws it as a shield;
  // a brick wall would be a different device on the same card.
  shield: {
    id: 'shield',
    label: 'VPN gateway',
    color: '#6ee7b7',
    parts: [
      { kind: 'path', d: 'M12 3.2 19.2 6v5.9c0 4.2-2.9 7.1-7.2 9.2-4.3-2.1-7.2-5-7.2-9.2V6L12 3.2Z' },
      { kind: 'path', d: 'M9.4 11.9l1.9 1.9 3.4-3.7' },
    ],
  },
  server: {
    id: 'server',
    label: 'server',
    color: '#7fd6c1',
    parts: [
      { kind: 'rect', x: 3, y: 4, w: 18, h: 6, rx: 1.6 },
      { kind: 'rect', x: 3, y: 14, w: 18, h: 6, rx: 1.6 },
      { kind: 'path', d: 'M7 7h.01M7 17h.01' },
    ],
  },
  desktop: {
    id: 'desktop',
    label: 'workstation',
    color: '#8aa4c0',
    parts: [
      { kind: 'rect', x: 3, y: 4, w: 18, h: 12, rx: 2 },
      { kind: 'path', d: 'M9 20h6M12 16v4' },
    ],
  },
  laptop: {
    id: 'laptop',
    label: 'laptop',
    color: '#8aa4c0',
    parts: [
      { kind: 'rect', x: 4, y: 5, w: 16, h: 10, rx: 1.6 },
      { kind: 'path', d: 'M2 19h20' },
    ],
  },
  nas: {
    id: 'nas',
    label: 'storage',
    color: '#7fd6c1',
    parts: [
      { kind: 'rect', x: 4, y: 4, w: 16, h: 16, rx: 2.5 },
      { kind: 'circle', cx: 12, cy: 12, r: 4 },
      { kind: 'path', d: 'M12 12h.01' },
    ],
  },
  database: {
    id: 'database',
    label: 'database',
    color: '#f0a25c',
    parts: [
      { kind: 'ellipse', cx: 12, cy: 6, rx: 7, ry: 2.8 },
      { kind: 'path', d: 'M5 6v12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8V6' },
      { kind: 'path', d: 'M5 12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8' },
    ],
  },
  hypervisor: {
    id: 'hypervisor',
    label: 'hypervisor',
    color: '#e57000',
    parts: [
      { kind: 'rect', x: 3.5, y: 4, w: 17, h: 5, rx: 1.6 },
      { kind: 'rect', x: 5.5, y: 9.5, w: 13, h: 5, rx: 1.6 },
      { kind: 'rect', x: 7.5, y: 15, w: 9, h: 5, rx: 1.6 },
    ],
  },
  container: {
    id: 'container',
    label: 'container host',
    color: '#4aa8ff',
    parts: [
      { kind: 'path', d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3Z' },
      { kind: 'path', d: 'M4 7.5l8 4.5 8-4.5M12 12v9' },
    ],
  },
  printer: {
    id: 'printer',
    label: 'printer',
    color: '#b9a3ff',
    parts: [
      { kind: 'path', d: 'M7 8V4h10v4' },
      { kind: 'rect', x: 4, y: 8, w: 16, h: 7, rx: 2 },
      { kind: 'path', d: 'M7 15h10v5H7z' },
    ],
  },
  camera: {
    id: 'camera',
    label: 'camera',
    color: '#ff7a9c',
    parts: [
      { kind: 'path', d: 'M4 8l12-3 2 6-12 3z' },
      { kind: 'path', d: 'M6 14v3a3 3 0 0 0 3 3h1' },
      { kind: 'circle', cx: 18.5, cy: 6.5, r: 1 },
    ],
  },
  phone: {
    id: 'phone',
    label: 'phone',
    color: '#a3e635',
    parts: [
      { kind: 'rect', x: 7, y: 3, w: 10, h: 18, rx: 2.4 },
      { kind: 'path', d: 'M11 18.5h2' },
    ],
  },
  iot: {
    id: 'iot',
    label: 'embedded device',
    color: '#c4b5fd',
    parts: [
      { kind: 'rect', x: 7, y: 7, w: 10, h: 10, rx: 2 },
      { kind: 'path', d: 'M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4' },
    ],
  },
  cloud: {
    id: 'cloud',
    label: 'cloud service',
    color: '#8fb6ff',
    parts: [{ kind: 'path', d: 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.6 1.6A3.2 3.2 0 0 0 7 18Z' }],
  },
  unknown: {
    id: 'unknown',
    label: 'device',
    color: '#8896a8',
    parts: [
      { kind: 'circle', cx: 12, cy: 12, r: 8 },
      { kind: 'path', d: 'M9.7 9.6a2.5 2.5 0 1 1 3.4 2.3c-.65.28-1.1.9-1.1 1.6v.3' },
      { kind: 'path', d: 'M12 17h.01' },
    ],
  },
};

/** Icon ids that mean the same thing on a network map. */
const SHAPE_ALIASES: Record<string, BasicShapeId> = {
  router: 'router',
  wrouter: 'router',
  modem: 'router',
  gateway: 'router',
  switch: 'switch',
  hub: 'switch',
  bridge: 'switch',
  panel: 'switch',
  balancer: 'switch',
  'topo-ring': 'switch',
  'topo-star': 'switch',
  'topo-mesh': 'switch',
  'topo-bus': 'switch',
  ap: 'accessPoint',
  repeater: 'accessPoint',
  firewall: 'firewall',
  vpn: 'shield',
  ids: 'firewall',
  opnsense: 'firewall',
  pfsense: 'firewall',
  openwrt: 'router',
  server: 'server',
  web: 'server',
  mail: 'server',
  dns: 'server',
  media: 'server',
  monitoring: 'server',
  git: 'server',
  desktop: 'desktop',
  windows: 'desktop',
  vm: 'desktop',
  thinclient: 'desktop',
  laptop: 'laptop',
  macos: 'laptop',
  nas: 'nas',
  synology: 'nas',
  truenas: 'nas',
  database: 'database',
  hypervisor: 'hypervisor',
  proxmox: 'hypervisor',
  vmware: 'hypervisor',
  container: 'container',
  docker: 'container',
  kubernetes: 'container',
  printer: 'printer',
  camera: 'camera',
  phone: 'phone',
  android: 'phone',
  ios: 'phone',
  iot: 'iot',
  cloud: 'cloud',
  unknown: 'unknown',
};

/** A distribution is still "a machine": the map shows the role, not the logo. */
const SERVER_OS_IDS = new Set([
  'linux',
  'ubuntu',
  'debian',
  'mint',
  'fedora',
  'arch',
  'alpine',
  'rhel',
  'centos',
  'rocky',
  'alma',
  'suse',
  'kali',
  'gentoo',
  'nixos',
  'raspberrypi',
  'freebsd',
  'openbsd',
]);

/**
 * Which network-map symbol a card wears. Anything the registry knows as a device
 * keeps its own shape; an OS icon or a flowchart shape becomes the device it
 * describes (a distribution is a server, a router firmware is a router), because a
 * map full of vendor logos is not a network diagram.
 */
export function basicShapeFor(iconId: string | undefined): BasicShapeId {
  if (!iconId) return 'unknown';
  const alias = SHAPE_ALIASES[iconId];
  if (alias) return alias;
  if (SERVER_OS_IDS.has(iconId)) return 'server';
  return 'unknown';
}
