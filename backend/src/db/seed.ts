import bcrypt from 'bcryptjs';
import { pool } from '../config/db';
import { env } from '../config/env';

async function seed() {
  console.log('Seeding Community Digital Platform database...');

  const baseMedia = `${env.publicMediaBase}/uploads/seed`;

  // 1. Default Section (ready for future LGA / State expansion)
  const sectionRes = await pool.query(
    `INSERT INTO sections (name, slug, section_type, description, is_active)
     VALUES ($1, $2, 'community', $3, TRUE)
     ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [
      'Ihioma Clan',
      'ihioma-clan',
      'Primary community digital home preserving annual carnival media, local history, news, and educational stories.',
    ]
  );
  const sectionId = sectionRes.rows[0].id;

  // Planned future LGA section (inactive/preview placeholder for roadmap visibility in admin)
  await pool.query(
    `INSERT INTO sections (name, slug, section_type, description, is_active)
     VALUES ($1, $2, 'lga', $3, FALSE)
     ON CONFLICT (slug) DO NOTHING`,
    [
      'Regional LGA Heritage Network',
      'regional-lga-network',
      'Reserved structural section for Phase 3 multi-community & LGA expansion.',
    ]
  );

  // 2. Demo Users covering key roles
  const adminHash = await bcrypt.hash('AdminPass2026!', 10);
  const editorHash = await bcrypt.hash('EditorPass2026!', 10);
  const archiveHash = await bcrypt.hash('ArchivePass2026!', 10);

  const superAdmin = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, section_id, bio, location)
     VALUES ($1, $2, $3, 'super_admin', $4, $5, $6)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`,
    [
      'Chidi Okafor',
      'admin@ihiomaclan-archive.org',
      adminHash,
      sectionId,
      'Community platform steward and technical maintainer.',
      'Lagos / Ihioma Clan',
    ]
  );
  const adminId = superAdmin.rows[0].id;

  const editor = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, section_id, bio, location)
     VALUES ($1, $2, $3, 'editor', $4, $5, $6)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`,
    [
      'Ngozi Nwosu',
      'editor@ihiomaclan-archive.org',
      editorHash,
      sectionId,
      'Local journalist and editor documenting civic development and cultural events.',
      'Ihioma Clan',
    ]
  );
  const editorId = editor.rows[0].id;

  const archivist = await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, section_id, bio, location)
     VALUES ($1, $2, $3, 'archive_manager', $4, $5, $6)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`,
    [
      'Elder Emeka Obi',
      'archive@ihiomaclan-archive.org',
      archiveHash,
      sectionId,
      'Retired school headmaster and custodian of oral histories and annual carnival photo logs.',
      'Ihioma Clan',
    ]
  );
  const archivistId = archivist.rows[0].id;

  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, section_id, bio, location)
     VALUES ($1, $2, $3, 'contributor', $4, $5, $6)
     ON CONFLICT (email) DO NOTHING`,
    [
      'Amaka Eze (Diaspora Desk)',
      'amaka@ihiomaclan-archive.org',
      editorHash,
      sectionId,
      'London-based educator coordinating diaspora story submissions and archival translations.',
      'London, UK',
    ]
  );

  // 3. Categories
  const categories = [
    ['Community', 'community', 'both', 'Local announcements, civic affairs, and neighborhood stories.'],
    ['Carnival', 'carnival', 'news', 'Annual festival schedules, parade highlights, and cultural coverage.'],
    ['Development', 'development', 'news', 'Infrastructure, town hall, education, and health projects.'],
    ['Diaspora', 'diaspora', 'both', 'Updates, reunions, and projects connecting members abroad.'],
    ['Announcements', 'announcements', 'news', 'Official notices from town union and community committees.'],
    ['History', 'history', 'blog', 'Long-form historical documentation and elder interviews.'],
    ['Culture & Heritage', 'culture', 'blog', 'Music, masquerade lineages, language, and traditions.'],
    ['Education', 'education', 'blog', 'Explanatory guides, scholarships, and youth learning resources.'],
  ];
  for (const [name, slug, scope, desc] of categories) {
    await pool.query(
      `INSERT INTO categories (name, slug, scope, description)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (slug) DO NOTHING`,
      [name, slug, scope, desc]
    );
  }

  // 4. Site Settings (editable in Admin dashboard)
  const settings: Array<[string, unknown]> = [
    [
      'identity',
      {
        platformName: 'Ihioma Clan Community Archive & News',
        shortName: 'Ihioma Clan Archive',
        tagline: 'Preserving our carnival heritage, local history, and community stories for home and diaspora.',
        communityLocation: 'Ihioma Clan',
        contactEmail: 'hello@ihiomaclan-archive.org',
        annualHostingGoalNgn: 1800000,
        currency: 'NGN',
        adsEnabled: true,
        adPolicyNote:
          'Community sponsorship covers hosting, storage, domain, and backups. Lightweight labeled ads are a secondary income stream for platform maintenance and never influence editorial content.',
      },
    ],
    [
      'governance',
      {
        ownershipSummary:
          'The community retains ownership of the domain name, historical records, and all published editorial media. The developer licenses and maintains the software platform under a transparent written stewardship agreement.',
        backupSchedule: 'Automated weekly PostgreSQL snapshots and redundant off-site media backups.',
        moderationStandard:
          'Every public submission is reviewed by a community editor or archive manager for accuracy, respect, and photo/video permissions before publication.',
      },
    ],
  ];
  for (const [key, value] of settings) {
    await pool.query(
      `INSERT INTO site_settings (key, value)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [key, JSON.stringify(value)]
    );
  }

  // 5. News Articles
  const newsSeed = [
    {
      title: 'Annual Cultural Carnival 2026: Route, Safety Guidelines, and Diaspora Livestream Schedule',
      slug: 'annual-cultural-carnival-2026-route-and-livestream',
      summary:
        'Organizers have released the official parade route, youth troupe lineup, and low-bandwidth audio/photo updates schedule so members abroad can follow every moment.',
      body: `The Ihioma Clan Cultural Carnival Committee has published the finalized schedule for this year's annual celebration along the Palm Boulevard and Civic Square.\n\nParade bands representing all six quarters will assemble at 9:00 AM near the historic market junction, moving south toward the newly renovated town hall for the midday elders' address and masquerade showcase.\n\nBecause many members in London, Houston, Toronto, and across Nigeria rely on mobile connections, our volunteer media desk will upload compressed photo dispatches throughout the day alongside hourly text summaries directly to this platform's archive — eliminating the need to chase scattered clips across WhatsApp groups.\n\nVisitors attending in person are encouraged to park at the secondary school grounds and keep the emergency lane clear along East Avenue. Volunteer photographers wearing green archive lanyards are authorized to capture public parade moments; families may request removal of any image at any time via the community editor desk.`,
      category: 'carnival',
      tags: ['carnival-2026', 'parade', 'diaspora', 'schedule'],
      img: `${baseMedia}/carnival-parade-2025.jpg`,
      thumb: `${baseMedia}/carnival-parade-2025-thumb.jpg`,
      author: 'Ngozi Nwosu',
      editor: 'Chidi Okafor',
      isBreaking: true,
      daysAgo: 1,
      views: 428,
    },
    {
      title: 'New Civic Hall and Reading Room Officially Opened to the Public',
      slug: 'new-civic-hall-and-reading-room-opened',
      summary:
        'Jointly funded by local town union levies and diaspora chapter pledges, the solar-powered hall now houses a quiet reading room and public meeting space.',
      body: `After eighteen months of phased construction, the Ihioma Clan Civic Hall and Community Reading Room formally opened its doors this morning to residents, students, and visiting delegates.\n\nThe facility combines an open-air assembly hall with a ventilated archive and study wing equipped with solar lighting and charging points. Local historians and youth volunteers plan to use the back table every Saturday to digitize aging family photographs donated by elders.\n\nCommittee chair Chief O. Okeke thanked both home contributors and diaspora chapters whose transparent quarterly pledges covered roofing, electrical wiring, and seating. A printed ledger of contributions is available inside the hall and mirrored online on our Sponsorship & Transparency page.`,
      category: 'development',
      tags: ['civic-hall', 'infrastructure', 'diaspora-pledges', 'library'],
      img: `${baseMedia}/town-hall-development.jpg`,
      thumb: `${baseMedia}/town-hall-development-thumb.jpg`,
      author: 'Ngozi Nwosu',
      editor: 'Chidi Okafor',
      isBreaking: false,
      daysAgo: 4,
      views: 312,
    },
    {
      title: 'Call for Family Photos: Help Build the 1960s–1990s Village Square Archive',
      slug: 'call-for-family-photos-1960s-1990s-archive',
      summary:
        'The Archive Desk is inviting households and diaspora families to submit scanned photographs, event pamphlets, and audio recollections for permanent preservation.',
      body: `Many irreplaceable photographs from school prize-giving days, weddings, harvest festivals, and early carnival outings currently exist only inside a single living-room album or faded newspaper clipping.\n\nThis quarter, Elder Emeka Obi and our volunteer digitization team are cataloging materials from 1960 through 1999. If your family has clear photos, printed programs, or cassette recordings you wish to preserve publicly — or privately for family access only — you can upload them directly through the Submit page.\n\nContributors retain full credit on every record, and our moderation desk verifies dates, names, and permission notes before any item appears in the public gallery.`,
      category: 'announcements',
      tags: ['archives', 'call-for-submissions', 'history', 'preservation'],
      img: `${baseMedia}/historic-elders-1968.jpg`,
      thumb: `${baseMedia}/historic-elders-1968-thumb.jpg`,
      author: 'Elder Emeka Obi',
      editor: 'Ngozi Nwosu',
      isBreaking: false,
      daysAgo: 9,
      views: 256,
    },
    {
      title: 'Diaspora Chapter Delegates Confirm 2027 Youth Scholarship Cycle',
      slug: 'diaspora-chapter-delegates-2027-scholarship-cycle',
      summary:
        'Twelve undergraduate and vocational stipends will open for applications in February, coordinated with local school principals.',
      body: `Representatives from the UK, North America, and European diaspora chapters met virtually with the community education board to confirm funding for the 2027 scholarship cohort.\n\nTwelve awards — eight for university undergraduates and four for accredited technical and vocational apprenticeships — will be disbursed directly to institutions following transparent screening.\n\nFull application criteria and printable PDF forms will be published on the News desk on February 1, 2027.`,
      category: 'diaspora',
      tags: ['diaspora', 'scholarships', 'youth', 'education'],
      img: `${baseMedia}/community-library.jpg`,
      thumb: `${baseMedia}/community-library-thumb.jpg`,
      author: 'Amaka Eze (Diaspora Desk)',
      editor: 'Ngozi Nwosu',
      isBreaking: false,
      daysAgo: 14,
      views: 194,
    },
  ];

  for (const n of newsSeed) {
    await pool.query(
      `INSERT INTO news_articles
        (section_id, title, slug, summary, body, category, tags, featured_image_url, featured_thumbnail_url,
         author_id, author_name, editor_name, status, is_breaking, view_count, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'published',$13,$14, NOW() - ($15 || ' days')::interval)
       ON CONFLICT (slug) DO NOTHING`,
      [
        sectionId,
        n.title,
        n.slug,
        n.summary,
        n.body,
        n.category,
        n.tags,
        n.img,
        n.thumb,
        editorId,
        n.author,
        n.editor,
        n.isBreaking,
        n.views,
        String(n.daysAgo),
      ]
    );
  }

  // Draft article example so admin sees realistic states
  await pool.query(
    `INSERT INTO news_articles
      (section_id, title, slug, summary, body, category, tags, author_id, author_name, status)
     VALUES ($1,$2,$3,$4,$5,'community',$6,$7,$8,'draft')
     ON CONFLICT (slug) DO NOTHING`,
    [
      sectionId,
      'Quarterly Road Maintenance Schedule: East Market to School Junction',
      'quarterly-road-maintenance-schedule-draft',
      'Preliminary dates from the works committee pending sign-off on drainage material deliveries.',
      'Draft summary awaiting final confirmation from the Works Committee before publishing publicly.',
      ['roads', 'maintenance'],
      editorId,
      'Ngozi Nwosu',
    ]
  );

  // 6. Blog Series & Educational Posts
  const seriesRes1 = await pool.query(
    `INSERT INTO blog_series (title, slug, description)
     VALUES ($1, $2, $3)
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
     RETURNING id`,
    [
      'Community History 101',
      'community-history-101',
      'Foundational, well-sourced guides introducing younger generations and diaspora families to our town’s origins, landmarks, and governance.',
    ]
  );
  const historySeriesId = seriesRes1.rows[0].id;

  const seriesRes2 = await pool.query(
    `INSERT INTO blog_series (title, slug, description)
     VALUES ($1, $2, $3)
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
     RETURNING id`,
    [
      'Carnival Craft & Traditions',
      'carnival-craft-traditions',
      'Deep dives into the textiles, carved masks, rhythms, and choreography behind our annual celebration.',
    ]
  );
  const carnivalSeriesId = seriesRes2.rows[0].id;

  const blogSeed = [
    {
      title: 'How Our Market Square Became the Gathering Heart of Six Quarters',
      slug: 'how-our-market-square-became-gathering-heart',
      summary:
        'Tracing the civic evolution of the central square from a 1950s barter clearing to the modern home of town union assemblies and carnival finales.',
      body: `Long before paved roads reached the outskirts of town, every major decision in Ihioma Clan passed beneath the canopy of the central shade tree.\n\nOral accounts recorded from elders born in the 1930s describe how neighboring quarters brought palm oil, woven baskets, and yams on rotating market days. As trade grew, the square naturally evolved into the neutral ground where disputes were mediated, announcements were sung by the town crier, and returning relatives were greeted.\n\nWhen the first permanent civic platform was raised in 1968, builders deliberately aligned the steps to face the old tree so that newer generations would never lose sight of where the elders sat.\n\nUnderstanding that spatial history explains why today’s carnival parade still concludes in the exact same compass direction — uniting modern celebration with seventy years of shared civic memory.`,
      category: 'history',
      seriesId: historySeriesId,
      tags: ['history-101', 'market-square', 'oral-history', 'elders'],
      img: `${baseMedia}/historic-elders-1968.jpg`,
      thumb: `${baseMedia}/historic-elders-1968-thumb.jpg`,
      author: 'Elder Emeka Obi',
      roleLabel: 'Community Historian & Archive Manager',
      readTime: 6,
      daysAgo: 6,
      views: 342,
    },
    {
      title: 'Reading the Symbols of Traditional Masquerade Textiles and Carvings',
      slug: 'reading-symbols-of-masquerade-textiles-carvings',
      summary:
        'An educational primer explaining the raffia weaves, carved motifs, and cowrie accents carried during annual heritage processions.',
      body: `To a first-time visitor or young cousin watching from abroad, masquerade regalia can look purely theatrical. Yet almost every line carved into seasoned wood or knotted into dyed raffia conveys a specific proverb or lineage duty.\n\nWhite chalk and cowrie borders traditionally signify clarity, good counsel, and peace between households. Deep indigo strips woven beside terracotta ochre recall the fertile river clay and night gatherings where songs were rehearsed before the harvest.\n\nCarvers apprenticed for years before attempting a ceremonial headdress, learning not just how to shape symmetry with small adzes, but which stories each figure is permitted to dance. Preserving high-resolution photographs alongside careful written captions ensures that these meanings remain legible long after a fragile textile retires from the street.`,
      category: 'culture',
      seriesId: carnivalSeriesId,
      tags: ['masquerade', 'carving', 'textiles', 'heritage'],
      img: `${baseMedia}/masquerade-heritage.jpg`,
      thumb: `${baseMedia}/masquerade-heritage-thumb.jpg`,
      author: 'Amaka Eze',
      roleLabel: 'Diaspora Educator & Contributor',
      readTime: 5,
      daysAgo: 12,
      views: 289,
    },
    {
      title: 'A Family Guide to Preserving Old Photos on a Phone Without Losing Quality',
      slug: 'family-guide-preserving-old-photos',
      summary:
        'Practical, low-cost tips for scanning aging prints, recording elders’ captions, and submitting records cleanly to the community archive.',
      body: `You do not need expensive museum scanners to rescue fading family history.\n\nStart beside a bright window during late morning daylight, avoiding overhead bulbs that cast harsh glare on glossy paper. Hold your phone parallel to the print so the edges stay straight, and tap the screen to lock focus.\n\nMost importantly, capture the story right away: ask an elder who is standing on the left, roughly what year it was taken, and what occasion brought everyone together. Even a quick sixty-second voice note recorded on your phone makes a photograph ten times more valuable to future historians.\n\nWhen you upload via our platform, we keep your original file safe while generating a lightweight compressed thumbnail so cousins in low-bandwidth areas can browse without burning mobile data.`,
      category: 'education',
      seriesId: historySeriesId,
      tags: ['preservation', 'guide', 'how-to', 'archives'],
      img: `${baseMedia}/community-library.jpg`,
      thumb: `${baseMedia}/community-library-thumb.jpg`,
      author: 'Chidi Okafor',
      roleLabel: 'Platform Steward',
      readTime: 4,
      daysAgo: 19,
      views: 215,
    },
  ];

  for (const b of blogSeed) {
    await pool.query(
      `INSERT INTO blog_posts
        (section_id, title, slug, summary, body, category, series_id, tags, featured_image_url, featured_thumbnail_url,
         author_id, author_name, author_role_label, read_time_minutes, status, view_count, published_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'published',$15, NOW() - ($16 || ' days')::interval)
       ON CONFLICT (slug) DO NOTHING`,
      [
        sectionId,
        b.title,
        b.slug,
        b.summary,
        b.body,
        b.category,
        b.seriesId,
        b.tags,
        b.img,
        b.thumb,
        archivistId,
        b.author,
        b.roleLabel,
        b.readTime,
        b.views,
        String(b.daysAgo),
      ]
    );
  }

  // 7. Archive Collections
  const col2025 = await pool.query(
    `INSERT INTO archive_collections
      (section_id, title, slug, description, year, event_name, location, cover_image_url, cover_thumbnail_url, is_featured, is_public, curator_id, view_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,TRUE,$10,618)
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
     RETURNING id`,
    [
      sectionId,
      'Carnival 2025: Unity Parade & Cultural Showcase',
      'carnival-2025-unity-parade',
      'Full documentary photography, ceremonial performances, and field notes from the 2025 annual cultural carnival along Palm Boulevard.',
      2025,
      'Annual Cultural Carnival',
      'Palm Boulevard & Civic Square',
      `${baseMedia}/carnival-parade-2025.jpg`,
      `${baseMedia}/carnival-parade-2025-thumb.jpg`,
      archivistId,
    ]
  );
  const col2025Id = col2025.rows[0].id;

  const colHeritage = await pool.query(
    `INSERT INTO archive_collections
      (section_id, title, slug, description, year, event_name, location, cover_image_url, cover_thumbnail_url, is_featured, is_public, curator_id, view_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,TRUE,$10,485)
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
     RETURNING id`,
    [
      sectionId,
      'Elders & Civic Foundations (1960–1975)',
      'elders-and-civic-foundations-1960-1975',
      'Restored sepia prints, town union minutes, and oral-history summaries documenting the founding elders and early square gatherings.',
      1968,
      'Historical Records',
      'Old Market Square',
      `${baseMedia}/historic-elders-1968.jpg`,
      `${baseMedia}/historic-elders-1968-thumb.jpg`,
      archivistId,
    ]
  );
  const colHeritageId = colHeritage.rows[0].id;

  const colMasq = await pool.query(
    `INSERT INTO archive_collections
      (section_id, title, slug, description, year, event_name, location, cover_image_url, cover_thumbnail_url, is_featured, is_public, curator_id, view_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE,TRUE,$10,390)
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
     RETURNING id`,
    [
      sectionId,
      'Masquerade & Textile Heritage Catalog',
      'masquerade-textile-heritage-catalog',
      'Respectful ethnographic documentation of ceremonial masks, woven raffia regalia, and performance traditions across annual festivals.',
      2024,
      'Carnival 2024',
      'Central Arena',
      `${baseMedia}/masquerade-heritage.jpg`,
      `${baseMedia}/masquerade-heritage-thumb.jpg`,
      archivistId,
    ]
  );
  const colMasqId = colMasq.rows[0].id;

  // Private collection example (demonstrates access-controlled flag in schema & admin)
  const colPrivate = await pool.query(
    `INSERT INTO archive_collections
      (section_id, title, slug, description, year, event_name, location, cover_image_url, cover_thumbnail_url, is_featured, is_public, curator_id, view_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,FALSE,FALSE,$10,14)
     ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title
     RETURNING id`,
    [
      sectionId,
      'Restricted Land & Minutes Ledger (Members Only)',
      'restricted-land-minutes-ledger',
      'Internal community governance documents reserved for verified council members and authorized archive managers (Phase 2 access control).',
      1984,
      'Governance Records',
      'Town Union Secretariat',
      `${baseMedia}/community-library.jpg`,
      `${baseMedia}/community-library-thumb.jpg`,
      adminId,
    ]
  );
  const colPrivateId = colPrivate.rows[0].id;

  // 8. Archive Items (clear existing duplicates only if empty)
  const existingItems = await pool.query(`SELECT COUNT(*)::int AS cnt FROM archive_items`);
  if (existingItems.rows[0].cnt === 0) {
    const items = [
      {
        colId: col2025Id,
        title: 'Opening Troupe & Drummers on Palm Boulevard',
        desc: 'Lead dancers in beaded headdresses and emerald/gold woven cloth leading the opening procession toward Civic Square.',
        year: 2025,
        event: 'Annual Cultural Carnival',
        loc: 'Palm Boulevard',
        contributor: 'Ihioma Clan Media Volunteer Desk',
        type: 'photo',
        url: `${baseMedia}/carnival-parade-2025.jpg`,
        thumb: `${baseMedia}/carnival-parade-2025-thumb.jpg`,
        extVideo: null,
        tags: ['parade', 'dancers', 'drummers', 'carnival-2025'],
        rights: 'Community Archive License — Free for personal viewing and non-commercial family sharing with credit.',
        isPublic: true,
        views: 214,
      },
      {
        colId: col2025Id,
        title: 'Civic Hall Gathering After the Midday Parade',
        desc: 'Families, elders, and returning diaspora visitors conversing outside the newly refurbished hall after the keynote address.',
        year: 2025,
        event: 'Annual Cultural Carnival',
        loc: 'Civic Square',
        contributor: 'Ngozi Nwosu',
        type: 'photo',
        url: `${baseMedia}/town-hall-development.jpg`,
        thumb: `${baseMedia}/town-hall-development-thumb.jpg`,
        extVideo: null,
        tags: ['civic-hall', 'community', 'reunion', 'carnival-2025'],
        rights: 'Photographed during public community gathering; contact editor for removal requests.',
        isPublic: true,
        views: 158,
      },
      {
        colId: col2025Id,
        title: 'Youth Reading Room & Digitization Session Recap',
        desc: 'Students and local historians inspecting newly scanned prints brought in by families during Carnival week.',
        year: 2025,
        event: 'Annual Cultural Carnival',
        loc: 'Community Library',
        contributor: 'Amaka Eze',
        type: 'photo',
        url: `${baseMedia}/community-library.jpg`,
        thumb: `${baseMedia}/community-library-thumb.jpg`,
        extVideo: null,
        tags: ['youth', 'library', 'digitization', 'carnival-2025'],
        rights: 'Educational archive use permitted with attribution.',
        isPublic: true,
        views: 129,
      },
      {
        colId: colHeritageId,
        title: 'Council of Elders Beneath the Central Shade Tree (c. 1968)',
        desc: 'Rare sepia portrait capturing representatives from the founding quarters during an annual harvest assembly.',
        year: 1968,
        event: 'Historical Records',
        loc: 'Old Market Square',
        contributor: 'Obi Family Collection',
        type: 'photo',
        url: `${baseMedia}/historic-elders-1968.jpg`,
        thumb: `${baseMedia}/historic-elders-1968-thumb.jpg`,
        extVideo: null,
        tags: ['1968', 'elders', 'sepia', 'market-square'],
        rights: 'Donated to Ihioma Clan Digital Archive by the Obi family for permanent public education.',
        isPublic: true,
        views: 304,
      },
      {
        colId: colHeritageId,
        title: 'Oral History Transcript Summary: Naming of the Six Quarters',
        desc: 'Annotated reference summary compiled from taped recollections of three senior elders in 2022.',
        year: 1972,
        event: 'Historical Records',
        loc: 'Town Union Archive',
        contributor: 'Elder Emeka Obi',
        type: 'document',
        url: `${baseMedia}/historic-elders-1968.jpg`,
        thumb: `${baseMedia}/historic-elders-1968-thumb.jpg`,
        extVideo: null,
        tags: ['transcript', 'oral-history', 'quarters', 'document'],
        rights: 'Public educational record; quote with citation to Ihioma Clan Community Archive.',
        isPublic: true,
        views: 112,
      },
      {
        colId: colMasqId,
        title: 'Ceremonial Carved Masks & Woven Raffia Display',
        desc: 'Three traditional wooden masks photographed in natural daylight during the 2024 heritage exhibition.',
        year: 2024,
        event: 'Carnival 2024',
        loc: 'Central Arena',
        contributor: 'Heritage Committee',
        type: 'photo',
        url: `${baseMedia}/masquerade-heritage.jpg`,
        thumb: `${baseMedia}/masquerade-heritage-thumb.jpg`,
        extVideo: null,
        tags: ['masquerade', 'masks', 'raffia', 'carnival-2024'],
        rights: 'Cultural heritage documentation; commercial reproduction prohibited without committee approval.',
        isPublic: true,
        views: 271,
      },
      {
        colId: colMasqId,
        title: 'Carnival 2024 Highlights Video Reel (External Stream)',
        desc: 'Curated 8-minute video highlight reel hosted externally to protect community bandwidth and server storage.',
        year: 2024,
        event: 'Carnival 2024',
        loc: 'Palm Boulevard',
        contributor: 'Diaspora Media Collective',
        type: 'video',
        url: `${baseMedia}/carnival-parade-2025.jpg`,
        thumb: `${baseMedia}/carnival-parade-2025-thumb.jpg`,
        extVideo: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        tags: ['video', 'highlights', 'carnival-2024', 'diaspora'],
        rights: 'Hosted externally to save bandwidth; credit Ihioma Clan Diaspora Media Collective.',
        isPublic: true,
        views: 184,
      },
      {
        colId: colMasqId,
        title: 'Evening Drum Ensemble Field Recording (Audio Clip)',
        desc: 'Ambient rhythm sample recorded near the central stage during the 2024 closing ceremony.',
        year: 2024,
        event: 'Carnival 2024',
        loc: 'Central Arena',
        contributor: 'Youth Cultural Guild',
        type: 'audio',
        url: `${baseMedia}/masquerade-heritage.jpg`,
        thumb: `${baseMedia}/masquerade-heritage-thumb.jpg`,
        extVideo: null,
        tags: ['audio', 'drums', 'music', 'carnival-2024'],
        rights: 'Community cultural record.',
        isPublic: true,
        views: 96,
      },
      {
        colId: colPrivateId,
        title: 'Town Union Minutes Binder — Volume IV (Restricted)',
        desc: 'Internal council minutes preserved for verified member review.',
        year: 1984,
        event: 'Governance Records',
        loc: 'Secretariat',
        contributor: 'Town Union Secretary',
        type: 'document',
        url: `${baseMedia}/community-library.jpg`,
        thumb: `${baseMedia}/community-library-thumb.jpg`,
        extVideo: null,
        tags: ['restricted', 'minutes'],
        rights: 'Members only — do not redistribute publicly.',
        isPublic: false,
        views: 14,
      },
    ];

    for (const it of items) {
      await pool.query(
        `INSERT INTO archive_items
          (collection_id, section_id, title, description, year, event_name, location, contributor_name,
           media_type, media_url, thumbnail_url, external_video_url, tags, rights_note, is_public, view_count, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          it.colId,
          sectionId,
          it.title,
          it.desc,
          it.year,
          it.event,
          it.loc,
          it.contributor,
          it.type,
          it.url,
          it.thumb,
          it.extVideo,
          it.tags,
          it.rights,
          it.isPublic,
          it.views,
          archivistId,
        ]
      );
    }
  }

  // 9. Upcoming Events
  const existingEvents = await pool.query(`SELECT COUNT(*)::int AS cnt FROM events`);
  if (existingEvents.rows[0].cnt === 0) {
    await pool.query(
      `INSERT INTO events (section_id, title, description, event_date, location, category, is_featured)
       VALUES
         ($1, 'Annual Cultural Carnival Parade & Showcase', 'Six-quarter street procession, masquerade showcase, and evening drum concert.', NOW() + interval '18 days', 'Palm Boulevard & Civic Square', 'carnival', TRUE),
         ($1, 'Saturday Photo Digitization Clinic', 'Bring old family prints for free scanning and metadata recording with volunteer archivists.', NOW() + interval '7 days', 'Civic Hall Reading Room', 'archive', TRUE),
         ($1, 'Diaspora Town Hall Zoom Briefing', 'Quarterly transparency review covering archive growth, hosting sponsorship, and 2027 scholarship criteria.', NOW() + interval '32 days', 'Online & Civic Hall', 'diaspora', FALSE)`,
      [sectionId]
    );
  }

  // 10. Pending Community Submissions (ready to demonstrate moderation queue!)
  const existingSubs = await pool.query(`SELECT COUNT(*)::int AS cnt FROM submissions`);
  if (existingSubs.rows[0].cnt === 0) {
    await pool.query(
      `INSERT INTO submissions
        (section_id, submission_type, title, body, submitter_name, submitter_email, submitter_location,
         suggested_year, suggested_event, suggested_collection_id, media_url, thumbnail_url, media_type, rights_confirmed, status)
       VALUES
         ($1, 'archive_media', '1979 Harvest Day Football Match Photo', 'We found a sharp black-and-white print from our late uncle’s album showing the East vs West quarter friendly match after the harvest festival.', 'Kelechi Mba', 'kelechi@example.com', 'Houston, TX (Diaspora)', 1979, 'Harvest Festival', $2, $3, $4, 'photo', TRUE, 'pending'),
         ($1, 'news_tip', 'Community Health Outreach Extended to Two Days', 'The volunteer nurses association confirmed free blood pressure and malaria screening will run both Friday and Saturday at the Civic Hall annex.', 'Dr. Ifeoma Udoh', 'ifeoma@example.com', 'Ihioma Clan', 2026, 'Health Outreach', NULL, NULL, NULL, NULL, TRUE, 'pending')`,
      [sectionId, colHeritageId, `${baseMedia}/historic-elders-1968.jpg`, `${baseMedia}/historic-elders-1968-thumb.jpg`]
    );
  }

  // 11. Community Sponsors (Primary Funding)
  const existingSponsors = await pool.query(`SELECT COUNT(*)::int AS cnt FROM sponsors`);
  if (existingSponsors.rows[0].cnt === 0) {
    await pool.query(
      `INSERT INTO sponsors (name, tier, description, website_url, logo_text, annual_contribution_ngn, covers_label, is_active)
       VALUES
         ('Ihioma Clan Diaspora Union (UK Chapter)', 'founding_patron', 'Annual patronage underwriting cloud object storage and off-site backups.', 'https://example.org', 'ICDU·UK', 650000, 'Archive Storage & Backups', TRUE),
         ('Palm Grove Community Pharmacy', 'annual_sponsor', 'Local family-owned business supporting reliable web hosting and domain renewal.', 'https://example.org', 'PGP', 350000, 'Web Hosting & Domain', TRUE),
         ('Eastern Heritage Friends Circle', 'diaspora_circle', 'Collective pledge by 14 alumni members funding digitization workshops.', 'https://example.org', 'EHFC', 320000, 'Digitization & Media Tools', TRUE),
         ('Okafor & Sons Building Materials', 'community_supporter', 'Supporting quarterly editor stipends and printing archival index cards.', 'https://example.org', 'O&S', 200000, 'Operations & Indexing', TRUE)`
    );
  }

  // 12. Secondary Ad Placements (Clearly separated, lightweight, non-intrusive)
  const existingAds = await pool.query(`SELECT COUNT(*)::int AS cnt FROM ad_placements`);
  if (existingAds.rows[0].cnt === 0) {
    await pool.query(
      `INSERT INTO ad_placements (slot, advertiser_name, headline, description, cta_label, target_url, label_text, is_active, impression_count, click_count)
       VALUES
         ('homepage_footer_banner', 'Greenfield Logistics & Cargo', 'Reliable Parcel Shipping Between UK, US & Nigeria', 'Door-to-door diaspora care packages with transparent tracking and pickup across major hubs.', 'Visit sponsor', 'https://example.com', 'Advertisement · Supports Platform Maintenance', TRUE, 1240, 48),
         ('news_inline_labeled', 'Sunlight Solar Systems', 'Affordable Home Solar Inverters for Town Residences', 'Local installation and warranty support designed for families and small shops.', 'See options', 'https://example.com', 'Advertisement · Secondary Developer Support', TRUE, 620, 21),
         ('blog_sidebar_labeled', 'Nsukka Heritage Press', 'Print Your Family History Book in Hardcover', 'Small-batch archival printing for community histories, memoirs, and school yearbooks.', 'Learn more', 'https://example.com', 'Advertisement · Non-Editorial Placement', TRUE, 410, 17)`
    );
  }

  // 13. Analytics seed data (so Admin Overview shows realistic traffic & diaspora vs home breakdown)
  const existingAnalytics = await pool.query(`SELECT COUNT(*)::int AS cnt FROM analytics_events`);
  if (existingAnalytics.rows[0].cnt === 0) {
    const regions = [
      ['NG', false, 18],
      ['GB', true, 12],
      ['US', true, 10],
      ['CA', true, 6],
      ['DE', true, 3],
    ] as const;

    for (const [code, isDiaspora, count] of regions) {
      for (let i = 0; i < count; i++) {
        const type = i % 3 === 0 ? 'archive_view' : i % 3 === 1 ? 'news_view' : 'blog_view';
        const path =
          type === 'archive_view'
            ? '/archives/carnival-2025-unity-parade'
            : type === 'news_view'
              ? '/news/annual-cultural-carnival-2026-route-and-livestream'
              : '/blog/how-our-market-square-became-gathering-heart';
        const title =
          type === 'archive_view'
            ? 'Carnival 2025: Unity Parade'
            : type === 'news_view'
              ? 'Annual Cultural Carnival 2026 Schedule'
              : 'How Our Market Square Became the Gathering Heart';
        const daysAgo = (i * 2) % 28;
        await pool.query(
          `INSERT INTO analytics_events (event_type, path, entity_type, entity_title, region_code, is_diaspora, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW() - ($7 || ' days')::interval)`,
          [type, path, type.replace('_view', ''), title, code, isDiaspora, String(daysAgo)]
        );
      }
    }
  }

  console.log('Seed complete.');
  console.log('Demo credentials:');
  console.log('  Super Admin:     admin@ihiomaclan-archive.org / AdminPass2026!');
  console.log('  Editor:          editor@ihiomaclan-archive.org / EditorPass2026!');
  console.log('  Archive Manager: archive@ihiomaclan-archive.org / ArchivePass2026!');
  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
