'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Shirt, BookOpen, BarChart3, Luggage, CloudSun } from 'lucide-react';

const links = [
  { href: '/closet', label: 'Closet', icon: Shirt },
  { href: '/outfits', label: 'Outfits', icon: BookOpen },
  { href: '/weather', label: 'Weather', icon: CloudSun },
  { href: '/packing', label: 'Packing', icon: Luggage },
  { href: '/stats', label: 'Stats', icon: BarChart3 },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-gray-200 shadow-lg md:top-0 md:bottom-auto md:border-t-0 md:border-b">
      <div className="max-w-5xl mx-auto flex items-center justify-between px-4 py-2">
        <Link href="/" className="hidden md:flex items-center gap-2 font-bold text-xl text-indigo-600">
          <span>🧥</span> ThreadVault
        </Link>
        <div className="flex w-full md:w-auto justify-around md:justify-end gap-1 md:gap-2">
          {links.map(({ href, label, icon: Icon }) => {
            const active = path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col md:flex-row items-center gap-1 md:gap-1.5 px-3 py-2 rounded-xl text-xs md:text-sm font-medium transition-colors ${
                  active
                    ? 'text-indigo-600 bg-indigo-50'
                    : 'text-gray-500 hover:text-indigo-500 hover:bg-gray-50'
                }`}
              >
                <Icon size={20} />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
