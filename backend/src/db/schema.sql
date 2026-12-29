-- Community Digital Platform Database Schema
-- Designed for single-community MVP with clean expansion hooks for multi-community / LGA / state sections.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Future expansion: communities, LGAs, and state-level sections
CREATE TABLE IF NOT EXISTS sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(120) UNIQUE NOT NULL,
  section_type VARCHAR(30) NOT NULL DEFAULT 'community' CHECK (section_type IN ('community', 'lga', 'state')),
  parent_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Roles matching the project brief (full set ready for Phase 2 & 3 expansion)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM (
      'super_admin',
      'community_admin',
      'editor',
      'contributor',
      'moderator',
      'archive_manager',
      'sponsor_manager',
      'member'
    );
  END IF;
END$$;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'member',
  section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  bio TEXT,
  location VARCHAR(120),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Media assets uploaded via Multer (tracks original + low-bandwidth preview thumbnail)
CREATE TABLE IF NOT EXISTS media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  filename VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  media_type VARCHAR(30) NOT NULL CHECK (media_type IN ('photo', 'video', 'audio', 'document')),
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  file_url TEXT NOT NULL,
  thumbnail_url TEXT,
  width INTEGER,
  height INTEGER,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  rights_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categories shared or scoped to news/blog
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(80) UNIQUE NOT NULL,
  scope VARCHAR(20) NOT NULL DEFAULT 'both' CHECK (scope IN ('news', 'blog', 'both')),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- News articles
CREATE TABLE IF NOT EXISTS news_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  title VARCHAR(220) NOT NULL,
  slug VARCHAR(240) UNIQUE NOT NULL,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'community',
  tags TEXT[] NOT NULL DEFAULT '{}',
  featured_image_url TEXT,
  featured_thumbnail_url TEXT,
  media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name VARCHAR(120) NOT NULL,
  editor_name VARCHAR(120),
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'archived')),
  is_breaking BOOLEAN NOT NULL DEFAULT FALSE,
  event_date TIMESTAMPTZ,
  event_location VARCHAR(180),
  view_count INTEGER NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ,
  scheduled_for TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Educational blog series / collections (e.g., "Community History 101")
CREATE TABLE IF NOT EXISTS blog_series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(140) NOT NULL,
  slug VARCHAR(140) UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Educational & long-form blog posts
CREATE TABLE IF NOT EXISTS blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  title VARCHAR(220) NOT NULL,
  slug VARCHAR(240) UNIQUE NOT NULL,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'history',
  series_id UUID REFERENCES blog_series(id) ON DELETE SET NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  featured_image_url TEXT,
  featured_thumbnail_url TEXT,
  media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  author_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name VARCHAR(120) NOT NULL,
  author_role_label VARCHAR(100),
  read_time_minutes INTEGER NOT NULL DEFAULT 4,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published', 'archived')),
  view_count INTEGER NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Archive collections (e.g., "Carnival 2025", "Elders & Early Square 1968")
CREATE TABLE IF NOT EXISTS archive_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(200) UNIQUE NOT NULL,
  description TEXT NOT NULL,
  year INTEGER NOT NULL,
  event_name VARCHAR(160) NOT NULL,
  location VARCHAR(160),
  cover_image_url TEXT,
  cover_thumbnail_url TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  curator_id UUID REFERENCES users(id) ON DELETE SET NULL,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Archive items (photos, videos, documents, audio)
CREATE TABLE IF NOT EXISTS archive_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID REFERENCES archive_collections(id) ON DELETE CASCADE,
  section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  year INTEGER NOT NULL,
  event_name VARCHAR(160) NOT NULL,
  location VARCHAR(160),
  contributor_name VARCHAR(140) NOT NULL,
  media_type VARCHAR(20) NOT NULL CHECK (media_type IN ('photo', 'video', 'document', 'audio')),
  media_url TEXT NOT NULL,
  thumbnail_url TEXT,
  external_video_url TEXT,
  media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  rights_note TEXT,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  allow_download BOOLEAN NOT NULL DEFAULT TRUE,
  view_count INTEGER NOT NULL DEFAULT 0,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Upcoming events & announcements (surfaced on homepage)
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT,
  event_date TIMESTAMPTZ NOT NULL,
  location VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL DEFAULT 'community',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Community submissions awaiting moderation
CREATE TABLE IF NOT EXISTS submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID REFERENCES sections(id) ON DELETE SET NULL,
  submission_type VARCHAR(30) NOT NULL CHECK (submission_type IN ('news_tip', 'blog_post', 'archive_media', 'event_coverage')),
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  submitter_name VARCHAR(120) NOT NULL,
  submitter_email VARCHAR(160),
  submitter_location VARCHAR(120),
  suggested_year INTEGER,
  suggested_event VARCHAR(160),
  suggested_collection_id UUID REFERENCES archive_collections(id) ON DELETE SET NULL,
  media_asset_id UUID REFERENCES media_assets(id) ON DELETE SET NULL,
  media_url TEXT,
  thumbnail_url TEXT,
  media_type VARCHAR(20),
  rights_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  moderator_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Community sponsors (primary funding model: hosting, domain, storage, maintenance)
CREATE TABLE IF NOT EXISTS sponsors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  tier VARCHAR(40) NOT NULL DEFAULT 'community_supporter' CHECK (tier IN ('founding_patron', 'annual_sponsor', 'community_supporter', 'diaspora_circle')),
  description TEXT,
  website_url TEXT,
  logo_text VARCHAR(80),
  annual_contribution_ngn INTEGER NOT NULL DEFAULT 0,
  covers_label VARCHAR(160),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Secondary ad placements (strictly separated, clearly labeled developer support)
CREATE TABLE IF NOT EXISTS ad_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot VARCHAR(60) NOT NULL CHECK (slot IN ('homepage_footer_banner', 'news_inline_labeled', 'blog_sidebar_labeled')),
  advertiser_name VARCHAR(140) NOT NULL,
  headline VARCHAR(140) NOT NULL,
  description VARCHAR(240) NOT NULL,
  cta_label VARCHAR(40) NOT NULL DEFAULT 'Learn more',
  target_url TEXT NOT NULL,
  label_text VARCHAR(80) NOT NULL DEFAULT 'Advertisement · Supports Platform Maintenance',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  impression_count INTEGER NOT NULL DEFAULT 0,
  click_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Basic analytics events (lightweight privacy-friendly telemetry, diaspora vs home)
CREATE TABLE IF NOT EXISTS analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(40) NOT NULL CHECK (event_type IN ('page_view', 'archive_view', 'news_view', 'blog_view', 'ad_click', 'download')),
  path VARCHAR(255) NOT NULL,
  entity_type VARCHAR(40),
  entity_id UUID,
  entity_title VARCHAR(200),
  region_code VARCHAR(10) NOT NULL DEFAULT 'NG',
  is_diaspora BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Platform settings (single-row key-value store for easy non-technical admin editing)
CREATE TABLE IF NOT EXISTS site_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_status_pub ON news_articles(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_status_pub ON blog_posts(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_archive_items_filters ON archive_items(year, media_type, is_public);
CREATE INDEX IF NOT EXISTS idx_archive_items_collection ON archive_items(collection_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at DESC, event_type);
