import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Pool } = pg;

const DRY_RUN = process.argv.includes('--dry-run');
const DELETE_TEST_DUMMY = process.argv.includes('--delete-dummy');

const WORKSPACE_ROOT = process.cwd();
const UPLOADS_ROOT = path.join(WORKSPACE_ROOT, 'public', 'wp-content', 'uploads');
const VALID_YEAR_DIR_RE = /^(2022|2023|2024|2025|2026)\//;

const MONTHS_ID = {
  januari: '01',
  februari: '02',
  pebruari: '02',
  maret: '03',
  april: '04',
  mei: '05',
  juni: '06',
  juli: '07',
  agustus: '08',
  september: '09',
  oktober: '10',
  november: '11',
  nopember: '11',
  desember: '12',
};

const IPKD_CATS = new Set(['ipkd', 'ipkd2022', 'ipkd2023', 'ipkd2024', 'ipkd2025', 'ipkd2026']);
const EXCLUDED_PENGUMUMAN_RE =
  /cpns|pppk|seleksi|selter|bpr|pdam|dirut|dewas|komisaris|jptp|jpt pratama|nomenklatur|meterai|sanggah|skd|skb|ukk|kelulusan|administrasi|wawancara|asesmen|makalah|rekam jejak|psikotest|lowong|formasi|beasiswa|sayembara|lomba|rekrutmen|tenaga|rentang penghasilan|surat pencarian pengembang/i;
const TRANSPARANSI_KEYWORD_RE =
  /apbd|rkpd|rpjmd|rpjpd|rpd|renja|renstra|perda|perwal|kepwal|rlppd|lppd|lkpd|lakip|lkip|sakip|neraca|calk|kua|ppas|dpa|dppa|rka|lra|bmd|rup|opini|bpk|bumd|hibah|bansos|bagan unit organisasi|standar harga|pelaporan tindak pidana korupsi|kegiatan strategis|program kerja|peta potensi|keuangan|anggaran|pendapatan|belanja|pembiayaan/i;

function loadEnvFiles() {
  for (const filename of ['.env.local', '.env']) {
    const envPath = path.join(WORKSPACE_ROOT, filename);
    if (!fs.existsSync(envPath)) continue;
    const content = fs.readFileSync(envPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^([^#=]+)=(.*)$/);
      if (!match) continue;
      const key = match[1].trim();
      if (process.env[key]) continue;
      let val = match[2].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

function createPool() {
  loadEnvFiles();
  const connectionString = process.env.DATABASE_URL?.trim();
  const localHosts = new Set(['localhost', '127.0.0.1', '::1']);
  if (connectionString) {
    let isLocal = false;
    try {
      isLocal = localHosts.has(new URL(connectionString).hostname.toLowerCase());
    } catch {
      isLocal = false;
    }
    return new Pool({
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
  }
  const host = process.env.DB_HOST || 'localhost';
  const isLocal = localHosts.has(host.toLowerCase());
  return new Pool({
    host,
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'db_smi_temp',
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
}

function parseIndoDate(raw) {
  if (!raw) return null;
  const clean = String(raw).replace(/<[^>]*>/g, '').trim().toLowerCase();
  const m = clean.match(/(\d{1,2})\s+([a-z]+)\s+(\d{4})/);
  if (!m) return null;
  const mon = MONTHS_ID[m[2]];
  if (!mon) return null;
  const yearNum = parseInt(m[3], 10);
  const monthNum = parseInt(mon, 10);
  const dayNum = parseInt(m[1], 10);
  const check = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
  if (
    check.getUTCFullYear() !== yearNum ||
    check.getUTCMonth() + 1 !== monthNum ||
    check.getUTCDate() !== dayNum
  ) {
    return null;
  }
  const day = String(dayNum).padStart(2, '0');
  return `${m[3]}-${mon}-${day}`;
}

function cleanTitle(raw) {
  return String(raw || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    // Fix typos like "SukabumiNomor. 23 Tahun 2025tentang"
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/(\d{4})([a-z])/gi, '$1 $2')
    // Remove leading numbering like "1. ", "09. ", "1.1.1.1 "
    .replace(/^\d+(?:\.\d+)*\.?\s*[-–]?\s*/, '')
    // Remove trailing .pdf and WP numeric copy suffix if present in filename-derived titles
    .replace(/\.pdf$/i, '')
    .replace(/\.+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function titleFromFilename(fileName) {
  const base = fileName
    .replace(/\.pdf$/i, '')
    // Strip trailing WordPress duplicate suffix like -1, -2, -3 (but NOT years like -2023..-2029)
    .replace(/-(?!20[12]\d)\d+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleanTitle(base);
}

function normalizeTitleKey(title) {
  return cleanTitle(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function slugifyTitle(title) {
  const slug = String(title || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 220);
  return slug || 'dokumen-transparansi';
}

function extractPdfRels(text) {
  if (!text) return [];
  const unescaped = String(text)
    .replace(/\\\//g, '/')
    .replace(/\\u0022/gi, '"');
  const matches = unescaped.match(/wp-content\/uploads\/[^\s"'<>\\\]]+\.pdf/gi) || [];
  return [
    ...new Set(
      matches.map((item) => {
        let rel = item.replace(/^wp-content\/uploads\//i, '');
        try {
          rel = decodeURIComponent(rel);
        } catch {
          // keep raw
        }
        return rel;
      })
    ),
  ];
}

function extractAnchorPdfPairs(html) {
  if (!html) return [];
  const unescaped = String(html).replace(/\\\//g, '/').replace(/\\u0022/gi, '"');
  const pairs = [];
  const seen = new Set();
  const re = /<a\b[^>]*href="[^"]*wp-content\/uploads\/([^"'<>]+\.pdf)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(unescaped)) !== null) {
    let rel = m[1];
    try {
      rel = decodeURIComponent(rel);
    } catch {
      // keep raw
    }
    const label = m[2].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    const key = rel.toLowerCase();
    if (!label || /^download$|^unduh$/i.test(label)) continue;
    if (!seen.has(key)) {
      seen.add(key);
      pairs.push({ rel, label });
    }
  }
  return pairs;
}

function walkYearPdfs(dir, base, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkYearPdfs(full, base, out);
    } else if (entry.name.toLowerCase().endsWith('.pdf')) {
      const rel = path.relative(base, full).replace(/\\/g, '/');
      if (!VALID_YEAR_DIR_RE.test(rel)) continue;
      const stat = fs.statSync(full);
      const buf = fs.readFileSync(full);
      const isValidPdf = buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
      const hash = crypto.createHash('sha1').update(buf).digest('hex');
      out.push({
        rel,
        name: entry.name,
        size: stat.size,
        mtimeYmd: stat.mtime.toISOString().slice(0, 10),
        hash,
        isValidPdf,
      });
    }
  }
  return out;
}

function toPublicPdfUrl(rel) {
  return (
    '/wp-content/uploads/' +
    rel
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/')
  );
}

async function main() {
  const pool = createPool();
  try {
    const diskPdfs = walkYearPdfs(UPLOADS_ROOT, UPLOADS_ROOT);
    const diskByRel = new Map();
    for (const p of diskPdfs) {
      diskByRel.set(p.rel.toLowerCase(), p);
    }

    // 1. Parse TablePress IPKD tables for authoritative titles + publication dates
    const tpRes = await pool.query(
      `SELECT id, post_title, post_content
       FROM wp_posts
       WHERE post_type = 'tablepress_table' AND post_title ILIKE 'IPKD%'
       ORDER BY id`
    );
    const tpBySlug = new Map();
    for (const tp of tpRes.rows) {
      let rows = [];
      try {
        rows = JSON.parse(tp.post_content);
      } catch {
        continue;
      }
      for (let i = 1; i < rows.length; i += 1) {
        const [col0, col1] = rows[i] || [];
        const hrefMatch = String(col0 || '').match(/href="https?:\/\/[^/]+\/([^/"]+)\/?"/i);
        const label = String(col0 || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        const dateYmd = parseIndoDate(col1);
        if (hrefMatch) {
          tpBySlug.set(hrefMatch[1].toLowerCase(), { label, dateYmd, tpTitle: tp.post_title });
        }
      }
    }

    // 2. Load attachment metadata from wp_posts for fallback dates
    const attRes = await pool.query(
      `SELECT TO_CHAR(post_date, 'YYYY-MM-DD') AS post_date_ymd, post_title, guid
       FROM wp_posts
       WHERE post_type = 'attachment' AND (post_mime_type ILIKE '%pdf%' OR guid ILIKE '%.pdf')`
    );
    const attByRel = new Map();
    for (const row of attRes.rows) {
      const rels = extractPdfRels(row.guid);
      if (rels[0]) {
        attByRel.set(rels[0].toLowerCase(), {
          dateYmd: row.post_date_ymd,
          title: row.post_title,
        });
      }
    }

    // 3. Load all published WordPress posts & pages with their categories
    const postsRes = await pool.query(
      `SELECT p.id, p.post_type, p.post_name, p.post_title,
              TO_CHAR(p.post_date, 'YYYY-MM-DD') AS post_date_ymd,
              p.post_content,
              COALESCE(ARRAY_AGG(DISTINCT t.slug) FILTER (WHERE tt.taxonomy = 'category'), '{}') AS cat_slugs
       FROM wp_posts p
       LEFT JOIN wp_term_relationships tr ON tr.object_id = p.id
       LEFT JOIN wp_term_taxonomy tt ON tt.term_taxonomy_id = tr.term_taxonomy_id
       LEFT JOIN wp_terms t ON t.term_id = tt.term_id
       WHERE p.post_status = 'publish' AND p.post_type IN ('post', 'page')
       GROUP BY p.id, p.post_type, p.post_name, p.post_title, p.post_date, p.post_content
       ORDER BY p.id`
    );

    const selected = [];
    const seenPdfRels = new Set();
    const seenTitleKeys = new Set();
    const seenHashes = new Set();
    const excludedRels = new Set();

    function addCandidate({ title, effectiveDate, rel, source, allowSameHash = false }) {
      const disk = diskByRel.get(rel.toLowerCase());
      if (!disk || !disk.isValidPdf) return false;
      const cleaned = cleanTitle(title).slice(0, 255);
      if (!cleaned) return false;

      const relKey = disk.rel.toLowerCase();
      const titleKey = normalizeTitleKey(cleaned);

      // Avoid exact duplicate title
      if (seenTitleKeys.has(titleKey)) return false;
      // Avoid duplicate file path unless explicitly intentional IPKD indicator
      if (!allowSameHash && (seenPdfRels.has(relKey) || seenHashes.has(disk.hash))) {
        return false;
      }

      const finalDate =
        effectiveDate && /^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)
          ? effectiveDate
          : attByRel.get(relKey)?.dateYmd || disk.mtimeYmd;

      selected.push({
        title: cleaned,
        effectiveDate: finalDate,
        rel: disk.rel,
        pdfUrl: toPublicPdfUrl(disk.rel),
        source,
      });
      seenPdfRels.add(relKey);
      seenTitleKeys.add(titleKey);
      seenHashes.add(disk.hash);
      return true;
    }

    // PASS 1: Official IPKD category posts (preserve every distinct IPKD indicator even when sharing a combined PDF!)
    for (const p of postsRes.rows) {
      const isIpkd = p.cat_slugs.some((c) => IPKD_CATS.has(c));
      if (!isIpkd) continue;
      const rels = extractPdfRels(p.post_content).filter((r) => diskByRel.has(r.toLowerCase()));
      if (rels.length === 0) continue;
      const tpInfo = tpBySlug.get(String(p.post_name || '').toLowerCase());
      const rawTitle = p.post_title || tpInfo?.label;
      const effectiveDate = tpInfo?.dateYmd || p.post_date_ymd;
      addCandidate({
        title: rawTitle,
        effectiveDate,
        rel: rels[0],
        source: `IPKD(${p.cat_slugs.join(',')})#${p.id}`,
        allowSameHash: true,
      });
    }

    // Mark LHKPN and Pengumuman CPNS/PPPK/Selter PDFs as excluded
    for (const p of postsRes.rows) {
      const isLhkpn =
        p.cat_slugs.includes('lhkpn') ||
        p.cat_slugs.includes('lhkpn2025') ||
        /harta kekayaan|lhkpn/i.test(p.post_title);
      const isPengumumanOnly =
        p.cat_slugs.includes('pengumuman') && EXCLUDED_PENGUMUMAN_RE.test(p.post_title);
      const isNewsRecruitment = EXCLUDED_PENGUMUMAN_RE.test(p.post_title);
      if (isLhkpn || isPengumumanOnly || isNewsRecruitment) {
        for (const r of extractPdfRels(p.post_content)) {
          excludedRels.add(r.toLowerCase());
        }
      }
    }

    // PASS 2: Non-IPKD WordPress posts/pages containing finance, planning, regulation, or transparency PDFs
    for (const p of postsRes.rows) {
      if (p.cat_slugs.some((c) => IPKD_CATS.has(c))) continue;
      const isLhkpn =
        p.cat_slugs.includes('lhkpn') ||
        p.cat_slugs.includes('lhkpn2025') ||
        /harta kekayaan|lhkpn/i.test(p.post_title);
      if (isLhkpn) continue;
      if (EXCLUDED_PENGUMUMAN_RE.test(p.post_title)) continue;

      const rels = extractPdfRels(p.post_content).filter((r) => diskByRel.has(r.toLowerCase()));
      if (rels.length === 0) continue;

      // Only include if post title matches transparency/finance/regulation/planning keywords
      if (!TRANSPARANSI_KEYWORD_RE.test(p.post_title)) continue;

      if (rels.length === 1) {
        addCandidate({
          title: p.post_title,
          effectiveDate: p.post_date_ymd,
          rel: rels[0],
          source: `POST#${p.id}`,
          allowSameHash: false,
        });
      } else {
        // Multi-PDF post (e.g. "Anggaran Pendapatan Belanja Daerah 2024", "PROGRAM KERJA PEMERINTAH DAERAH")
        const anchorPairs = extractAnchorPdfPairs(p.post_content);
        const labelByRel = new Map(anchorPairs.map((x) => [x.rel.toLowerCase(), x.label]));
        for (const rel of rels) {
          const anchorLabel = labelByRel.get(rel.toLowerCase());
          let docTitle = anchorLabel || titleFromFilename(path.basename(rel));
          // Disambiguate generic anchor labels from multi-PDF posts by appending year if missing
          if (!/\b20\d{2}\b/.test(docTitle)) {
            const yearMatch = p.post_title.match(/\b(20\d{2})\b/);
            if (yearMatch) docTitle = `${docTitle} ${yearMatch[1]}`;
          }
          addCandidate({
            title: docTitle,
            effectiveDate: p.post_date_ymd,
            rel,
            source: `MULTI-POST#${p.id}`,
            allowSameHash: false,
          });
        }
      }
    }

    // PASS 3: Remaining unique transparency/finance/planning PDFs on disk not linked in any post
    const sortedDisk = [...diskPdfs].sort((a, b) => a.rel.localeCompare(b.rel));
    for (const disk of sortedDisk) {
      const relKey = disk.rel.toLowerCase();
      if (seenPdfRels.has(relKey) || seenHashes.has(disk.hash) || excludedRels.has(relKey)) {
        continue;
      }
      // Exclude 2025/08 person-name LHKPN PDFs
      if (disk.rel.startsWith('2025/08/') && /^[A-Z][A-Z-]+(-\d+)?\.pdf$/.test(disk.name)) {
        continue;
      }
      // Exclude Pengumuman/CPNS/PPPK/Selter/internal letter PDFs
      const derivedTitle = titleFromFilename(disk.name);
      if (EXCLUDED_PENGUMUMAN_RE.test(disk.name) || EXCLUDED_PENGUMUMAN_RE.test(derivedTitle)) {
        continue;
      }
      if (!TRANSPARANSI_KEYWORD_RE.test(derivedTitle)) {
        continue;
      }
      const effectiveDate = attByRel.get(relKey)?.dateYmd || disk.mtimeYmd;
      addCandidate({
        title: derivedTitle,
        effectiveDate,
        rel: disk.rel,
        source: 'DISK-ORPHAN',
        allowSameHash: false,
      });
    }

    // Sort newest effective_date first for clean review
    selected.sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate) || a.title.localeCompare(b.title));

    console.log(`Total selected transparency PDFs: ${selected.length}`);
    for (let i = 0; i < selected.length; i += 1) {
      const d = selected[i];
      console.log(
        `${String(i + 1).padStart(3)}. [${d.effectiveDate}] (${d.source}) "${d.title}" -> ${d.pdfUrl}`
      );
    }

    if (DRY_RUN) {
      console.log('\n[DRY RUN] No database changes made.');
      return;
    }

    // Ensure table exists, description defaults to '', and is_archive + author_id columns exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS public.transparansi (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        slug VARCHAR(255) UNIQUE NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        effective_date DATE NOT NULL,
        pdf_url VARCHAR(500) NOT NULL,
        status VARCHAR(20) DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED')),
        is_archive BOOLEAN NOT NULL DEFAULT FALSE,
        author_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await pool.query(`ALTER TABLE public.transparansi ALTER COLUMN description SET DEFAULT ''`);
    await pool.query(
      `ALTER TABLE public.transparansi ADD COLUMN IF NOT EXISTS is_archive BOOLEAN NOT NULL DEFAULT FALSE`
    );
    await pool.query(
      `ALTER TABLE public.transparansi ADD COLUMN IF NOT EXISTS author_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL`
    );
    const markedArchive = await pool.query(
      `UPDATE public.transparansi
       SET is_archive = TRUE
       WHERE pdf_url LIKE '/wp-content/uploads/%'
         AND COALESCE(is_archive, FALSE) = FALSE`
    );
    if ((markedArchive.rowCount ?? 0) > 0) {
      console.log(`\nMarked existing WP archive rows as is_archive=TRUE: ${markedArchive.rowCount}`);
    }

    if (DELETE_TEST_DUMMY) {
      const delRes = await pool.query(
        `DELETE FROM public.transparansi
         WHERE LOWER(TRIM(title)) = 'tes' AND description = 'Lorem ipsum dolor sit amet'
         RETURNING id, title`
      );
      console.log(`\nDeleted dummy test rows: ${delRes.rowCount}`);
    }

    // Load existing rows for idempotency
    const existingRes = await pool.query(
      `SELECT id, title, slug, pdf_url FROM public.transparansi`
    );
    const existingSlugs = new Set(existingRes.rows.map((r) => String(r.slug).toLowerCase()));
    const existingTitlePdfKeys = new Set(
      existingRes.rows.map(
        (r) => `${normalizeTitleKey(r.title)}||${String(r.pdf_url || '').toLowerCase()}`
      )
    );
    const existingTitles = new Set(existingRes.rows.map((r) => normalizeTitleKey(r.title)));

    let inserted = 0;
    let skipped = 0;

    for (const doc of selected) {
      const comboKey = `${normalizeTitleKey(doc.title)}||${doc.pdfUrl.toLowerCase()}`;
      if (existingTitlePdfKeys.has(comboKey) || existingTitles.has(normalizeTitleKey(doc.title))) {
        skipped += 1;
        continue;
      }

      const baseSlug = slugifyTitle(doc.title);
      let slug = baseSlug;
      let suffix = 2;
      while (existingSlugs.has(slug.toLowerCase())) {
        slug = `${baseSlug}-${suffix}`;
        suffix += 1;
      }

      await pool.query(
        `INSERT INTO public.transparansi (
           title, slug, description, effective_date, pdf_url, status, is_archive, created_at, updated_at
         )
         VALUES ($1, $2, '', $3::date, $4, 'PUBLISHED', TRUE, NOW(), NOW())`,
        [doc.title, slug, doc.effectiveDate, doc.pdfUrl]
      );
      existingSlugs.add(slug.toLowerCase());
      existingTitlePdfKeys.add(comboKey);
      existingTitles.add(normalizeTitleKey(doc.title));
      inserted += 1;
    }

    console.log(`\nImport finished: inserted=${inserted}, skipped_existing=${skipped}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
