"""Preview or insert movie metadata and validated images into an existing PostgreSQL schema."""
import argparse
import io
import json
import logging
import os
import re
import uuid
import warnings
from datetime import date
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv
from PIL import Image
from crawl_movies import Fetcher

LOG = logging.getLogger('import')
FORMATS = {'JPEG': ('jpg', 'image/jpeg'), 'PNG': ('png', 'image/png'), 'WEBP': ('webp', 'image/webp')}
MAX_BYTES = 15 * 1024 * 1024
MAX_PIXELS = 30_000_000
IDENT = re.compile(r'^[a-zA-Z_][a-zA-Z0-9_]*$')
FIELDS = {'title', 'posterUrl', 'bannerUrl', 'genre', 'duration', 'ageRating', 'releaseDate', 'endDate', 'status', 'description', 'shortDescription', 'trailerUrl', 'director', 'cast', 'language', 'format'}


def image_extension(data, content_type):
    if not data or len(data) > MAX_BYTES:
        raise ValueError('Invalid image size')
    with warnings.catch_warnings():
        warnings.simplefilter('error', Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(data)) as im:
            if im.format not in FORMATS or im.width * im.height > MAX_PIXELS:
                raise ValueError('Unsupported image format or dimensions')
            ext, mime = FORMATS[im.format]
            if content_type.split(';')[0].strip().lower() != mime:
                raise ValueError('Image MIME and actual format differ')
            im.verify()
        with Image.open(io.BytesIO(data)) as im:
            im.load()
    return ext


def save_image(fetcher, url, root, kind):
    if kind not in ('posters', 'banners'):
        raise ValueError('Invalid image kind')
    p = urlsplit(url or '')
    # Input must be public HTTP(S) metadata from a trusted crawl, not arbitrary user input.
    if p.scheme not in ('https', 'http') or not p.hostname or p.username or p.password:
        raise ValueError('Invalid remote image URL')
    allowed_hosts = {h.strip().lower() for h in os.getenv('MOVIE_IMAGE_HOSTS', 'files.betacorp.vn,www.betacinemas.vn,betacinemas.vn,moveek.com,cdn.moveek.com').split(',') if h.strip()}
    if p.hostname.lower() not in allowed_hosts:
        raise ValueError(f'Unapproved image host: {p.hostname}; review MOVIE_IMAGE_HOSTS')
    response = fetcher.response(url, stream=True)
    if response is None:
        raise ValueError('Image unavailable or blocked by source policy')
    with response:
        data = bytearray()
        for chunk in response.iter_content(64 * 1024):
            data.extend(chunk)
            if len(data) > MAX_BYTES:
                raise ValueError('Image exceeds 15 MiB')
        ext = image_extension(bytes(data), response.headers.get('Content-Type', ''))
    rel = Path('movie') / kind / f'{uuid.uuid4()}.{ext}'
    target = root / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.parent.resolve().is_relative_to(root):
        raise ValueError('Upload directory escapes configured root')
    temp = target.with_suffix('.tmp')
    try:
        with temp.open('xb') as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        temp.replace(target)
    finally:
        temp.unlink(missing_ok=True)
    return rel.as_posix()


def config_check(cfg):
    columns = cfg['columns']
    constants = cfg.get('constants', {})
    if not isinstance(columns, dict) or not isinstance(constants, dict):
        raise ValueError('columns/constants must be objects')
    if not set(columns) <= FIELDS or not {'title','posterUrl','releaseDate','status'} <= set(columns):
        raise ValueError('Invalid mapping or missing title, posterUrl, releaseDate, status')
    if columns['posterUrl'] != 'poster_url' or columns.get('bannerUrl', 'banner_url') != 'banner_url':
        raise ValueError('Expected backend columns poster_url/banner_url')
    ids = [cfg['schema'], cfg['table'], *columns.values(), *constants.keys()]
    if any(not isinstance(x, str) or not IDENT.fullmatch(x) for x in ids):
        raise ValueError('Invalid SQL identifier')
    if len(set(columns.values())) != len(columns) or set(columns.values()) & set(constants):
        raise ValueError('Duplicate mapped column')
    if any(x in ('id', 'created_at', 'updated_at') for x in [*columns.values(), *constants]):
        raise ValueError('Do not set id or audit timestamps; use existing database defaults')


def inspect_schema(conn, cfg):
    from psycopg.rows import dict_row
    with conn.cursor(row_factory=dict_row) as cur:
        cur.execute('''SELECT column_name, data_type, udt_schema, udt_name, is_nullable,
                   column_default, is_identity, is_generated, character_maximum_length
                   FROM information_schema.columns WHERE table_schema=%s AND table_name=%s
                   ORDER BY ordinal_position''', (cfg['schema'], cfg['table']))
        schema = {r['column_name']: dict(r) for r in cur.fetchall()}
        for info in schema.values():
            if info['data_type'] == 'USER-DEFINED':
                cur.execute('''SELECT e.enumlabel FROM pg_catalog.pg_enum e
                  JOIN pg_catalog.pg_type t ON t.oid=e.enumtypid
                  JOIN pg_catalog.pg_namespace n ON n.oid=t.typnamespace
                  WHERE n.nspname=%s AND t.typname=%s''', (info['udt_schema'],info['udt_name']))
                info['enum'] = [r['enumlabel'] for r in cur.fetchall()]
    if not schema:
        raise ValueError('Table not found or not visible to configured DB role')
    return schema


def required(info):
    return (info['is_nullable'] == 'NO' and info['column_default'] is None
            and info['is_identity'] == 'NO' and info['is_generated'] == 'NEVER')


def validate_schema(cfg, schema):
    mapped = set(cfg['columns'].values()) | set(cfg.get('constants', {}))
    unknown = mapped - set(schema)
    if unknown:
        raise ValueError(f'Unknown DB columns: {sorted(unknown)}. Edit mapping.json.')
    missing = [k for k,v in schema.items() if required(v) and k not in mapped]
    if missing:
        raise ValueError(f'Unmapped required columns: {missing}. Inspect actual schema/defaults.')
    for field in ('title','posterUrl','bannerUrl'):
        if field in cfg['columns'] and schema[cfg['columns'][field]]['data_type'] not in ('text','character varying','character'):
            raise ValueError(f'{field} must map to a text column')
    if schema[cfg['columns']['releaseDate']]['data_type'] != 'date':
        raise ValueError('releaseDate must map to a DATE column')
    for name in mapped:
        info = schema[name]
        if info['is_identity'] == 'YES' or info['is_generated'] != 'NEVER':
            raise ValueError(f'Cannot write generated column: {name}')
        if info['data_type'] not in ('text','character varying','character','smallint','integer','bigint','date','boolean','numeric','real','double precision') and not info.get('enum'):
            raise ValueError(f'Unsupported mapped column type: {name} ({info["data_type"]}); requires custom adapter')


def row_values(movie, cfg, schema):
    values = dict(cfg.get('constants', {}))
    for field, col in cfg['columns'].items():
        value = movie.get(field)
        if field == 'status':
            if value not in cfg['status_values']:
                raise ValueError('Unmapped status: ' + str(value))
            value = cfg['status_values'][value]
        if field == 'ageRating' and value is not None:
            value = cfg.get('age_rating_values', {}).get(value, value)
        if field in ('releaseDate', 'endDate') and value is not None:
            value = date.fromisoformat(value)
        if field == 'duration' and value is not None and (type(value) is not int or not 1 <= value <= 600):
            raise ValueError('Invalid duration')
        if field in ('posterUrl','bannerUrl') and value is not None:
            kind = 'posters' if field == 'posterUrl' else 'banners'
            if not re.fullmatch(rf'movie/{kind}/[0-9a-f-]{{36}}\.(?:jpg|jpeg|png|webp)', value):
                raise ValueError(f'Invalid stored path: {field}')
        if value is not None or schema[col]['column_default'] is None:
            values[col] = value
    for col, value in values.items():
        info = schema[col]
        if value is None and info['is_nullable'] == 'NO':
            raise ValueError(f'Missing required value: {col}')
        if value is None:
            continue
        typ = info['data_type']
        if info.get('enum') and value not in info['enum']:
            raise ValueError(f'Invalid enum {col}: {value!r}; allowed {info["enum"]}')
        if typ in ('text','character varying','character') and not isinstance(value,str):
            raise ValueError(f'{col} requires string')
        if typ in ('smallint','integer','bigint') and type(value) is not int:
            raise ValueError(f'{col} requires integer')
        if typ == 'date' and not isinstance(value,date):
            raise ValueError(f'{col} requires DATE')
        if typ == 'boolean' and type(value) is not bool:
            raise ValueError(f'{col} requires boolean')
        if typ in ('numeric','real','double precision') and type(value) not in (int,float):
            raise ValueError(f'{col} requires number')
        if info['character_maximum_length'] and isinstance(value,str) and len(value)>info['character_maximum_length']:
            raise ValueError(f'{col} exceeds max length')
    return values


def preview_movie(movie, cfg, schema):
    if not isinstance(movie, dict) or not isinstance(movie.get('title'), str) or not movie['title'].strip() or not movie.get('releaseDate') or not movie.get('posterUrl'):
        raise ValueError('Title, releaseDate and poster URL required; no fabricated values')
    mock = dict(movie)
    for field, folder in [('posterUrl','posters'),('bannerUrl','banners')]:
        if mock.get(field):
            mock[field] = f'movie/{folder}/00000000-0000-0000-0000-000000000000.webp'
    return row_values(mock,cfg,schema)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, default=Path('output/movies.json'))
    parser.add_argument('--mapping', type=Path, default=Path('mapping.json'))
    parser.add_argument('--env', type=Path, default=Path('.env'))
    parser.add_argument('--inspect', action='store_true', help='Only show DB columns; no mapping confirmation needed')
    parser.add_argument('--apply', action='store_true', help='Actually download and insert')
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO,format='%(levelname)s %(message)s')
    if args.inspect and args.apply:
        parser.error('Choose inspect or apply')
    load_dotenv(args.env, override=False)
    cfg = json.loads(args.mapping.read_text(encoding='utf-8'))
    config_check(cfg)
    if not os.getenv('PGDATABASE') or not os.getenv('PGUSER'):
        raise ValueError('Set PGDATABASE and PGUSER explicitly in .env')
    import psycopg
    from psycopg import sql
    table = sql.Identifier(cfg['schema'], cfg['table'])
    with psycopg.connect(connect_timeout=10, autocommit=True) as conn:
        # psycopg reads standard PG* environment variables; no credentials logged.
        schema = inspect_schema(conn,cfg)
        if args.inspect:
            print(json.dumps(schema,indent=2,ensure_ascii=False,default=str))
            return 0
        validate_schema(cfg,schema)
        if args.apply and cfg.get('confirmed') is not True:
            raise ValueError('Review mapping and set confirmed=true before apply')
        movies = json.loads(args.input.read_text(encoding='utf-8'))
        if not isinstance(movies,list) or not movies:
            raise ValueError('Expected a nonempty JSON array')
        root = None
        if args.apply:
            raw_root = os.getenv('APP_UPLOAD_DIR','')
            if not raw_root or not Path(raw_root).is_absolute():
                raise ValueError('APP_UPLOAD_DIR must be absolute backend upload root')
            root = Path(raw_root).resolve(strict=True)
            if not root.is_dir():
                raise ValueError('Upload root is not a directory')
        title_col, release_col = (sql.Identifier(cfg['columns'][x]) for x in ('title','releaseDate'))
        match = sql.SQL('SELECT 1 FROM {} WHERE lower(btrim({}))=lower(btrim(%s)) AND {} IS NOT DISTINCT FROM %s LIMIT 1').format(table,title_col,release_col)
        fetcher = Fetcher()
        counts = dict(inserted=0, skipped=0, valid=0, failed=0)
        try:
            for movie in movies:
                label = movie.get('title') if isinstance(movie,dict) else '<invalid>'
                paths = []
                try:
                    preview_movie(movie,cfg,schema)
                    key = (movie['title'],date.fromisoformat(movie['releaseDate']))
                    if conn.execute(match,key).fetchone():
                        counts['skipped'] += 1
                        LOG.info('SKIP existing: %s',label)
                        continue
                    if not args.apply:
                        counts['valid'] += 1
                        LOG.info('PREVIEW: %s',label)
                        continue
                    local = dict(movie)
                    local['posterUrl'] = save_image(fetcher,movie['posterUrl'],root,'posters')
                    paths.append(local['posterUrl'])
                    if movie.get('bannerUrl') and 'bannerUrl' in cfg['columns']:
                        try:
                            local['bannerUrl'] = save_image(fetcher,movie['bannerUrl'],root,'banners')
                            paths.append(local['bannerUrl'])
                        except Exception as exc:
                            local['bannerUrl'] = None
                            LOG.warning('Banner unavailable for %s: %s',label,exc)
                    else:
                        local['bannerUrl'] = None
                    values = row_values(local,cfg,schema)
                    duplicate = False
                    with conn.transaction():
                        conn.execute("SET LOCAL lock_timeout = '5s'")
                        conn.execute(sql.SQL('LOCK TABLE {} IN SHARE ROW EXCLUSIVE MODE').format(table))
                        if conn.execute(match,key).fetchone():
                            duplicate = True
                        else:
                            query = sql.SQL('INSERT INTO {} ({}) VALUES ({})').format(table,sql.SQL(', ').join(map(sql.Identifier,values)),sql.SQL(', ').join(sql.Placeholder() for _ in values))
                            conn.execute(query,list(values.values()))
                    if duplicate:
                        for path in paths:
                            (root/path).unlink(missing_ok=True)
                        counts['skipped'] += 1
                    else:
                        counts['inserted'] += 1
                        LOG.info('INSERTED: %s',label)
                except Exception as exc:
                    counts['failed'] += 1
                    LOG.error('FAILED %s: %s',label,exc)
                    if paths:
                        LOG.warning('Review possible orphan files (not auto-deleted): %s',paths)
        finally:
            fetcher.close()
        print(json.dumps(counts,indent=2))
        return int(counts['failed'] > 0)


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except Exception as exc:
        LOG.error('%s',exc)
        raise SystemExit(1)
