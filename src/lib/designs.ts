export const displays = [
  { id: 'dial', name: 'Dial', icon: 'clock' },
  { id: 'both', name: 'Both', icon: 'both' },
  { id: 'digital', name: 'Digital', icon: 'digits' }
] as const;

export const layouts = [
  { id: 'left', name: 'Clock left', stacked: 'Clock above' },
  { id: 'right', name: 'Clock right', stacked: 'Clock below' },
  { id: 'centre', name: 'Centred' },
  { id: 'grid', name: 'Day dots' }
] as const;

export type Display = typeof displays[number]['id'];
export type Layout = typeof layouts[number]['id'];

type Design = {
  id: string;
  name: string;
  layout: Layout;
  display: Display;
  dark: boolean;
};

// Keep the collection numbers stable so existing selections survive a reorder.
export const designs = [
  { id: '03', name: 'Paper Dial', layout: 'left', display: 'both', dark: false },
  { id: '14', name: 'Hundred Dots', layout: 'grid', display: 'both', dark: false },
  { id: '09', name: 'Blueprint', layout: 'centre', display: 'both', dark: true },
  { id: '10', name: 'Split Flap', layout: 'centre', display: 'digital', dark: true },
  { id: '06', name: 'Orbit', layout: 'left', display: 'both', dark: true },
  { id: '18', name: 'Deco', layout: 'left', display: 'both', dark: true },
  { id: '07', name: 'Sunroom', layout: 'left', display: 'both', dark: false },
  { id: '13', name: 'Bauhaus', layout: 'left', display: 'both', dark: false },
  { id: '19', name: 'Plum Blossom', layout: 'right', display: 'both', dark: false },
  { id: '02', name: 'Terminal', layout: 'right', display: 'both', dark: true }
] as const satisfies readonly Design[];

export type DesignId = typeof designs[number]['id'];

export const defaultDesign = designs[0];

export function designFor(id: unknown) {
  return designs.find(design => design.id === id) ?? defaultDesign;
}

export type Panel = 'design' | 'layout' | 'settings' | 'timezone' | 'install';
