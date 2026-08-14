import { ImageResponse } from 'next/og';

export const size = { width: 512, height: 512 };
export const contentType = 'image/png';

// App icon: "TV" monogram, off-white on the Field olive.
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#4b5320',
          color: '#faf9f6',
          fontSize: 232,
          fontWeight: 600,
          letterSpacing: '-8px',
        }}
      >
        TV
      </div>
    ),
    { ...size },
  );
}
