import Link from 'next/link';

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] text-center gap-8">
      <div>
        <div className="text-7xl mb-4">🧥</div>
        <h1 className="text-4xl font-bold text-gray-900 mb-2">ThreadVault</h1>
        <p className="text-lg text-gray-500">Your smart digital wardrobe</p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 w-full max-w-lg">
        {[
          { href: '/closet', emoji: '👕', label: 'My Closet' },
          { href: '/outfits', emoji: '✨', label: 'Outfits' },
          { href: '/weather', emoji: '🌤️', label: 'What to Wear' },
          { href: '/packing', emoji: '🧳', label: 'Packing Lists' },
          { href: '/stats', emoji: '📊', label: 'Style Stats' },
        ].map(({ href, emoji, label }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center gap-2 p-6 bg-white rounded-2xl shadow-sm border border-gray-100 hover:border-indigo-300 hover:shadow-md transition-all"
          >
            <span className="text-3xl">{emoji}</span>
            <span className="font-medium text-gray-700 text-sm">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
