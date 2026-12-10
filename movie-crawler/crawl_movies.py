"""Collect public movie metadata for a demo catalog, not booking data."""
import argparse
import hashlib
import json
import logging
import re
import time
import unicodedata
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urljoin, urlsplit, parse_qs, urlencode
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

SOURCES = [
    ('beta', 'https://www.betacinemas.vn/phim.htm', 'NOW_SHOWING'),
    ('moveek', 'https://moveek.com/dang-chieu/', 'NOW_SHOWING'),
    ('moveek', 'https://moveek.com/sap-chieu/', 'COMING_SOON'),
]
VN = timezone(timedelta(hours=7))
AGENT = 'MovieCatalogDemo/1.0'
LOG = logging.getLogger('crawler')
RATINGS = {'P', 'K', 'T13', 'T16', 'T18', 'C'}
LABELS = {'director': ['Đạo diễn'], 'cast': ['Diễn viên'], 'genre': ['Thể loại'],
          'language': ['Ngôn ngữ'], 'duration': ['Thời lượng'],
          'releaseDate': ['Ngày khởi chiếu', 'Khởi chiếu']}


def clean(value):
    return re.sub(r'\s+', ' ', str(value)).strip() if value else None


def normalized(value):
    return re.sub(r'[^\w]+', '', unicodedata.normalize('NFC', value or '').casefold())


def http_url(base, value):
    if not isinstance(value, str) or not value.strip():
        return None
    url = urljoin(base, value.strip())
    parsed = urlsplit(url)
    return url if parsed.scheme in ('http', 'https') and parsed.hostname else None


class Fetcher:
    def __init__(self, delay=2):
        self.session = requests.Session()
        self.session.headers.update({'User-Agent': AGENT, 'Accept-Language': 'vi-VN,vi;q=0.9'})
        self.delay = max(2, delay)
        self.last = {}
        self.robots = {}
        self.blocked = set()

    def close(self):
        self.session.close()

    def request(self, url, delay=None, stream=False):
        host = urlsplit(url).netloc
        wait = max(self.delay, delay or 0) - (time.monotonic() - self.last.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        self.last[host] = time.monotonic()
        # Do not follow redirects to unverified locations or bypass protection.
        return self.session.get(url, timeout=(10, 25), allow_redirects=False, stream=stream)

    def response(self, url, stream=False):
        p = urlsplit(url)
        origin = f'{p.scheme}://{p.netloc}'
        if origin in self.blocked:
            return None
        try:
            if origin not in self.robots:
                r = self.request(origin + '/robots.txt')
                if r.status_code == 404:
                    self.robots[origin] = True
                elif r.status_code == 200:
                    policy = RobotFileParser()
                    policy.parse(r.text.splitlines())
                    self.robots[origin] = policy
                else:
                    self.robots[origin] = False
            policy = self.robots[origin]
            if policy is False or (policy is not True and not policy.can_fetch(AGENT, url)):
                LOG.warning('Skipped by robots policy: %s', url)
                return None
            delay = None if policy is True else policy.crawl_delay(AGENT)
            if policy is not True:
                rate = policy.request_rate(AGENT)
                if rate and rate.requests:
                    delay = max(delay or 0, rate.seconds / rate.requests)
            r = self.request(url, delay, stream=stream)
            if r.status_code in (401, 403, 429):
                self.blocked.add(origin)
                LOG.warning('Stopping source: HTTP %s %s', r.status_code, origin)
                r.close()
                return None
            if r.status_code != 200:
                LOG.warning('HTTP %s: %s', r.status_code, url)
                r.close()
                return None
            return r
        except requests.RequestException as exc:
            LOG.warning('%s: %s', url, exc)
            return None

    def get(self, url):
        response = self.response(url)
        if response is None:
            return None
        with response:
            return BeautifulSoup(response.content, 'html.parser')


def links(soup, source, base):
    result = {}
    for a in soup.select('a[href]'):
        url = http_url(base, a['href'])
        if not url:
            continue
        p = urlsplit(url)
        if p.hostname != urlsplit(base).hostname:
            continue
        if source == 'beta':
            gf = parse_qs(p.query).get('gf', [])
            if p.path != '/chi-tiet-phim.htm' or not gf:
                continue
            url = f'{p.scheme}://{p.netloc}{p.path}?{urlencode({"gf": gf[0]})}'
        else:
            if not re.fullmatch(r'/phim/[^/]+/?', p.path):
                continue
            url = f'{p.scheme}://{p.netloc}{p.path.rstrip("/")}/'
        result[url] = None
    return list(result)


def meta(soup, key):
    tag = soup.find('meta', attrs={'property': key}) or soup.find('meta', attrs={'name': key})
    return clean(tag.get('content')) if tag else None


def movie_schema(soup):
    def walk(obj):
        if isinstance(obj, list):
            for x in obj:
                yield from walk(x)
        elif isinstance(obj, dict):
            kind = obj.get('@type', [])
            if 'Movie' in ([kind] if isinstance(kind, str) else kind or []):
                yield obj
            for key in ('@graph', 'mainEntity', 'itemListElement', 'item'):
                yield from walk(obj.get(key))
    for tag in soup.select('script[type="application/ld+json"]'):
        try:
            for movie in walk(json.loads(tag.get_text())):
                return movie
        except (ValueError, TypeError):
            continue
    return {}


def names(value):
    if not value:
        return None
    if isinstance(value, list):
        return clean(', '.join(filter(None, (names(v) for v in value))))
    if isinstance(value, dict):
        return clean(value.get('name'))
    return clean(value) if isinstance(value, str) else None


def image_value(value):
    if isinstance(value, list):
        return next((v for x in value if (v := image_value(x))), None)
    if isinstance(value, dict):
        return image_value(value.get('url') or value.get('contentUrl'))
    return value if isinstance(value, str) else None


def field(lines, aliases):
    all_labels = {x.casefold() for group in LABELS.values() for x in group}
    for i, line in enumerate(lines):
        for label in aliases:
            m = re.fullmatch(re.escape(label) + r'\s*:?\s*(.*)', line, re.I)
            if not m:
                continue
            value = clean(m.group(1)) or (lines[i+1] if i+1 < len(lines) else None)
            if value and value.rstrip(':').casefold() not in all_labels:
                return value
    return None


def parse_date(value):
    if not value:
        return None
    match = re.search(r'\b(\d{4}-\d{2}-\d{2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})\b', value)
    if not match:
        return None
    s = match.group(1)
    try:
        return (date.fromisoformat(s) if re.match(r'\d{4}-', s) else datetime.strptime(re.sub(r'[.-]', '/', s), '%d/%m/%Y').date()).isoformat()
    except ValueError:
        return None


def duration(value):
    value = value or ''
    m = re.fullmatch(r'PT(?:(\d+)H)?(?:(\d+)M)?', value, re.I)
    if m:
        n = int(m[1] or 0)*60 + int(m[2] or 0)
    else:
        m = re.search(r'\b(\d{1,3})\s*(?:phút|minutes?|min\b)', value, re.I)
        n = int(m[1]) if m else 0
    return n if 0 < n <= 600 else None


def poster(soup, title, base, source, schema):
    candidates = []
    for img in soup.select('img'):
        src = img.get('data-src') or img.get('data-lazy-src') or img.get('src')
        alt = clean(img.get('alt')) or ''
        url = http_url(base, src)
        if not url or alt.upper() in RATINGS:
            continue
        if normalized(alt) == normalized(title):
            return url
        if source == 'beta' and urlsplit(url).hostname == 'files.betacorp.vn':
            candidates.append(url)
    return http_url(base, image_value(schema.get('image'))) or (candidates[0] if candidates else None)


def banner(soup, base, schema):
    # Accept explicitly identified landscape/banner candidates only, never og:image blindly.
    for key in ('backdrop', 'backdropUrl', 'banner', 'bannerUrl'):
        url = http_url(base, image_value(schema.get(key)))
        if url:
            return url
    for tag in soup.select('img.movie-banner, img.movie-backdrop, .movie-banner img, .movie-backdrop img, img[data-role="movie-banner"]'):
        url = http_url(base, tag.get('data-src') or tag.get('src'))
        if url:
            return url
    return None


def trailer(soup, base, schema):
    item = schema.get('trailer')
    values = []
    if isinstance(item, dict):
        values.extend([item.get('embedUrl'), item.get('url')])
    for tag in soup.select('iframe, a, button'):
        values.extend(tag.get(k) for k in ('src', 'data-src', 'href', 'data-video', 'data-trailer'))
    for value in values:
        url = http_url(base, value)
        if url:
            p = urlsplit(url)
            if p.hostname in ('www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'youtu.be') and (p.path.startswith('/embed/') or p.path == '/watch' or p.hostname == 'youtu.be'):
                return url
    return None


def parse_movie(soup, source, url, status, today=None):
    today = today or datetime.now(VN).date()
    schema = movie_schema(soup)
    heading = soup.find('h2' if source == 'beta' else 'h1')
    title = clean(schema.get('name')) or (clean(heading.get_text(' ', strip=True)) if heading else None)
    if not title or title.casefold() in {'trailer', 'rạp', 'phim', 'chi tiết phim', 'loading'}:
        return None
    lines = [clean(s) for s in soup.stripped_strings if clean(s)]
    # Read metadata near the heading; avoid footer, reviews and unrelated listings.
    if heading:
        heading_text = clean(heading.get_text(' ', strip=True))
        start = next((i for i, line in enumerate(lines) if line == heading_text), 0)
        nearby = lines[start:start+45]
    else:
        nearby = lines[:45]
    fields = {key: field(nearby, labels) for key, labels in LABELS.items()}
    genre = fields['genre'] or names(schema.get('genre'))
    if not genre and source == 'moveek':
        for line in nearby[:10]:
            m = re.search(r'\d+\s*phút\s*[·•]\s*(.+)', line)
            if m:
                genre = clean(m[1]); break
    minutes = duration(fields['duration']) or duration(clean(schema.get('duration')))
    if not minutes and source == 'moveek':
        minutes = duration(' '.join(nearby[:10]))
    release = parse_date(fields['releaseDate'])
    # Listing status is authoritative for Moveek (including early screenings).
    # Beta's default list is now showing; future dated records are upcoming.
    if source == 'beta' and release and date.fromisoformat(release) > today:
        status = 'COMING_SOON'
    rating = clean(schema.get('contentRating'))
    rating = rating.upper() if rating and rating.upper() in RATINGS else None
    if not rating:
        for img in soup.select('img[alt]'):
            alt = img['alt'].strip().upper()
            if alt in RATINGS:
                rating = alt; break
    if not rating:
        for line in nearby[:10]:
            if line.upper() in RATINGS:
                rating = line.upper(); break
    description = clean(schema.get('description'))
    if not description and heading:
        for tag in heading.find_all_next(['p', 'h1', 'h2', 'h3'], limit=16):
            if tag.name.startswith('h'):
                break
            text = clean(tag.get_text(' ', strip=True))
            if text and len(text) >= 55 and not re.match(r'^(Đạo diễn|Diễn viên|Thể loại|Thời lượng|Khởi chiếu)', text, re.I):
                description = text; break
    if not description and source == 'moveek':
        description = meta(soup, 'og:description')
    return {
        'id': hashlib.sha256(url.encode()).hexdigest()[:16], 'title': title,
        'posterUrl': poster(soup, title, url, source, schema), 'bannerUrl': banner(soup, url, schema),
        'genre': genre, 'duration': minutes, 'ageRating': rating, 'releaseDate': release,
        'endDate': None, 'status': status, 'description': description,
        'shortDescription': (description[:197].rstrip() + '…' if len(description) > 200 else description) if description else None,
        'trailerUrl': trailer(soup, url, schema), 'director': fields['director'] or names(schema.get('director')),
        'cast': fields['cast'] or names(schema.get('actor')), 'language': fields['language'], 'format': None,
        'source': 'Beta Cinemas' if source == 'beta' else 'Moveek', 'sourceUrl': url,
    }


def merge_movies(movies):
    merged = {}
    for movie in movies:
        if not movie['title'] or not movie['posterUrl']:
            continue
        key = (normalized(movie['title']), movie['releaseDate']) if movie['releaseDate'] else (movie['sourceUrl'],)
        if key not in merged:
            merged[key] = movie.copy()
        else:
            current = merged[key]
            for name, value in movie.items():
                if current.get(name) is None and value is not None:
                    current[name] = value
    return list(merged.values())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', choices=['all', 'beta', 'moveek'], default='all')
    parser.add_argument('--limit', type=int, default=20, help='Maximum films per listing')
    parser.add_argument('--delay', type=float, default=2, help='Seconds between requests per host (min 2)')
    parser.add_argument('--output', type=Path, default=Path('output/movies.json'))
    args = parser.parse_args()
    if args.limit < 1 or args.delay < 2:
        parser.error('--limit must be >= 1; --delay must be >= 2')
    logging.basicConfig(level=logging.INFO, format='%(levelname)s %(message)s')
    fetcher = Fetcher(args.delay)
    records = []
    try:
        for source, base, status in SOURCES:
            if args.source not in ('all', source):
                continue
            page = fetcher.get(base)
            if page is None:
                continue
            urls = links(page, source, base)
            LOG.info('%s %s: %d links found', source, status, len(urls))
            for url in urls:
                detail = fetcher.get(url)
                if detail is None:
                    continue
                movie = parse_movie(detail, source, url, status)
                if movie:
                    records.append(movie)
                    LOG.info('%s: %s', source, movie['title'])
    finally:
        fetcher.close()
    movies = merge_movies(records)
    if not movies:
        LOG.error('No valid movies. Existing output left unchanged.')
        return 1
    args.output.parent.mkdir(parents=True, exist_ok=True)
    temp = args.output.with_suffix(args.output.suffix + '.tmp')
    temp.write_text(json.dumps(movies, ensure_ascii=False, indent=2), encoding='utf-8')
    temp.replace(args.output)
    LOG.info('Saved %d movies to %s', len(movies), args.output.resolve())
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
