import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// Apple touch icon — iOS rounds it; fill edge-to-edge with the Field olive.
export default function AppleIcon() {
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
          fontSize: 82,
          fontWeight: 600,
          letterSpacing: '-3px',
        }}
      >
        TV
      </div>
    ),
    { ...size },
  );
}
