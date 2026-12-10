/** Colour names → swatch hex for cards (variants carry their own hex on the PDP). */
export const COLOUR_HEX: Record<string, string> = {
  black: '#16130F', white: '#FFFFFF', ivory: '#FBF8F3', sand: '#D8C3A0', cream: '#F2E8D5', beige: '#D9C7A7', nude: '#E0BFA5',
  brown: '#6B4A2E', chocolate: '#4A2F1D', olive: '#6B6B3A', green: '#2F6B45', emerald: '#1F6B4F', sage: '#A3B09A', navy: '#1F2A44',
  blue: '#2F5A8A', 'sky blue': '#9CC3E4', red: '#B3261E', wine: '#6B1F2A', burgundy: '#6B1F2A', pink: '#E8A6B8', blush: '#F0C9C4',
  lilac: '#C8B6E2', yellow: '#E8C547', mustard: '#C9A227', orange: '#D9792B', gold: '#BC9E62', silver: '#C0C0C0', grey: '#8A8A8A',
  denim: '#4A6283', 'light wash': '#8FA6C2', 'mid wash': '#5D7BA0', 'dark wash': '#2E4363', khaki: '#BDB08A', taupe: '#8B7D6B',
}
export const colourHex = (name: string) => COLOUR_HEX[name.trim().toLowerCase()] ?? '#C9C1B4'
