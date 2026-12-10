import io
import json
import tempfile
import unittest
from pathlib import Path
from PIL import Image
from import_movies import image_extension, config_check, preview_movie, save_image
from crawl_movies import banner
from bs4 import BeautifulSoup

class ImportTests(unittest.TestCase):
    def image(self):
        buf = io.BytesIO()
        Image.new('RGB',(10,15)).save(buf,format='PNG')
        return buf.getvalue()

    def test_real_image(self):
        self.assertEqual(image_extension(self.image(),'image/png'), 'png')
        with self.assertRaises(ValueError):
            image_extension(self.image(),'image/jpeg')

    def test_banner(self):
        soup = BeautifulSoup('<img class="movie-banner" src="/banner.jpg">','html.parser')
        self.assertEqual(banner(soup,'https://example.com',{}),'https://example.com/banner.jpg')

    def test_local_path(self):
        data = self.image()
        class Response:
            headers = {'Content-Type':'image/png'}
            def __enter__(self): return self
            def __exit__(self,*args): pass
            def iter_content(self,size): yield data
        class Fetcher:
            def response(self,url,stream=False): return Response()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp).resolve()
            path = save_image(Fetcher(),'https://files.betacorp.vn/image.png',root,'posters')
            self.assertRegex(path,r'^movie/posters/[0-9a-f-]{36}\.png$')
            self.assertEqual((root/path).read_bytes(),data)

    def test_mapping_preview(self):
        cfg = json.loads(Path('mapping.example.json').read_text())
        config_check(cfg)
        cfg['columns'] = {k:v for k,v in cfg['columns'].items() if k in ('title','posterUrl','releaseDate','status')}
        info = dict(is_nullable='NO',column_default=None,is_identity='NO',is_generated='NEVER',character_maximum_length=None,data_type='text')
        schema = {v:dict(info) for v in cfg['columns'].values()}
        schema['release_date']['data_type']='date'
        schema['status']['enum']=['NOW_SHOWING']
        movie = dict(title='Demo',posterUrl='https://example.com/poster.png',releaseDate='2026-12-04',status='NOW_SHOWING')
        result=preview_movie(movie,cfg,schema)
        self.assertTrue(result['poster_url'].startswith('movie/posters/'))
        movie['status']='COMING_SOON'
        with self.assertRaises(ValueError): preview_movie(movie,cfg,schema)
