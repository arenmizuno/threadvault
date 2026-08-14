import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ThreadVault — Your smart digital wardrobe',
    short_name: 'ThreadVault',
    description:
      'Photograph your clothes, auto-tag them, track how often you wear things, and build outfits — all on your phone.',
    start_url: '/closet',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#faf9f6',
    theme_color: '#4b5320',
    categories: ['lifestyle', 'shopping', 'utilities'],
    icons: [
      { src: '/icon', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
