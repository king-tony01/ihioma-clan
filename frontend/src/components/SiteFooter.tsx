import React from 'react';
import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="footer-title">Umuora Community Archive &amp; News</div>
            <p style={{ fontSize: '0.88rem', lineHeight: 1.65, maxWidth: '34ch', margin: 0 }}>
              A lasting, community-sponsored digital home preserving annual carnival media, local
              history, timely news, and educational stories for members at home and abroad.
            </p>
          </div>

          <div>
            <div className="footer-title">Explore</div>
            <ul className="footer-links">
              <li><Link href="/news">Community News</Link></li>
              <li><Link href="/blog">Educational Blog</Link></li>
              <li><Link href="/archives">Carnival &amp; History Archives</Link></li>
              <li><Link href="/search">Search All Records</Link></li>
            </ul>
          </div>

          <div>
            <div className="footer-title">Participate</div>
            <ul className="footer-links">
              <li><Link href="/submit">Submit a Story or Photo</Link></li>
              <li><Link href="/sponsorship">Sponsor &amp; Transparency</Link></li>
              <li><Link href="/sponsorship#governance">Ownership &amp; Ad Policy</Link></li>
              <li><Link href="/admin">Editor &amp; Admin Desk</Link></li>
            </ul>
          </div>

          <div>
            <div className="footer-title">Low-Bandwidth First</div>
            <p style={{ fontSize: '0.84rem', lineHeight: 1.6, margin: 0 }}>
              Enable <strong>Data Saver</strong> in the header for ~90% smaller preview images on
              mobile connections. Full-resolution archive files remain preserved for downloads and
              research.
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            &copy; {new Date().getFullYear()} Umuora Autonomous Community. Community owns all
            domain &amp; archive records.
          </span>
          <span>Structured for future LGA &amp; state heritage network expansion.</span>
        </div>
      </div>
    </footer>
  );
}
