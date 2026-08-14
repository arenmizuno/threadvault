import { redirect } from 'next/navigation';

// The bottom nav covers every section, so there's no separate landing page —
// the app opens straight into the closet.
export default function Home() {
  redirect('/closet');
}
