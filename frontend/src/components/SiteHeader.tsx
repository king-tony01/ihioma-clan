'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Wifi, WifiOff, ShieldCheck } from 'lucide-react';
import { useApp } from '@/lib/context';

const NAV_ITEMS = [
  { href: '/', label: 'Home' },
  { href: '/news', label: 'News' },
  { href: '/blog', label: 'Blog & History' },
  { href: '/archives', label: 'Archives' },
  { href: '/submit', label: 'Submit' },
  { href: '/sponsorship', label: 'Transparency' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { dataSaver, toggleDataSaver, user } = useApp();

  return (
    <>
      <div className="topbar">
        <div className="container topbar-inner">
          <span>
            Community-sponsored digital archive &amp; newsroom — serving members at home and in the diaspora
          </span>
          <Link href="/sponsorship" style={{ textDecoration: 'underline', fontWeight: 500 }}>
            How this platform is funded
          </Link>
        </div>
      </div>

      <header className="site-header">
        <div className="container header-inner">
          <Link href="/" className="brand-mark" onClick={() => setMenuOpen(false)}>
            <div className="brand-crest" aria-hidden="true">I</div>
            <div>
              <div className="brand-text-title">Ihioma Clan Archive</div>
              <div className="brand-text-sub">Heritage · Carnival · News</div>
            </div>
          </Link>

          <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Primary">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/search"
              className={`nav-link ${pathname === '/search' ? 'active' : ''}`}
              onClick={() => setMenuOpen(false)}
            >
              Search
            </Link>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              id="btn-data-saver"
              onClick={toggleDataSaver}
              className={`datasaver-toggle ${dataSaver ? 'active' : ''}`}
              title="Use lightweight compressed previews to reduce mobile data usage"
              aria-pressed={dataSaver}
            >
              {dataSaver ? <WifiOff size={14} /> : <Wifi size={14} />}
              <span>{dataSaver ? 'Data Saver ON' : 'Data Saver'}</span>
            </button>

            <Link href="/admin" className="btn btn-outline btn-sm" id="nav-admin-link">
              <ShieldCheck size={15} />
              <span>{user ? 'Admin' : 'Sign in'}</span>
            </Link>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
