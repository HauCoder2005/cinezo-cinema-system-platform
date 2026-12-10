import unittest
from datetime import date
from bs4 import BeautifulSoup
from crawl_movies import parse_movie, links, merge_movies, parse_date, duration

class TestCrawler(unittest.TestCase):
    def test_beta(self):
        soup = BeautifulSoup('''<img src="https://files.betacorp.vn/poster.jpg"><img alt="T16" src="rating.png">
        <h2>Phim giả lập</h2><p>Đây là nội dung giả lập đủ dài để kiểm tra việc đọc mô tả của bộ phim trong unit test.</p>
        <div>Đạo diễn:</div><div>Người A</div><div>Diễn viên:</div><div>Người B</div>
        <div>Thể loại:</div><div>Hài</div><div>Thời lượng:</div><div>120 phút</div>
        <div>Ngày khởi chiếu:</div><div>05/12/2026</div><iframe src="https://www.youtube.com/embed/test"></iframe>''', 'html.parser')
        record = parse_movie(soup,'beta','https://www.betacinemas.vn/chi-tiet-phim.htm?gf=demo','NOW_SHOWING',date(2026,12,4))
        self.assertEqual(record['duration'], 120)
        self.assertEqual(record['ageRating'], 'T16')
        self.assertEqual(record['director'], 'Người A')
        self.assertEqual(record['releaseDate'], '2026-12-05')
        self.assertEqual(record['status'], 'COMING_SOON')
        self.assertTrue(record['description'])
        self.assertIsNone(record['bannerUrl'])
        self.assertEqual(len(merge_movies([record,record])),1)

    def test_moveek(self):
        soup = BeautifulSoup('''<img alt="Demo" src="https://cdn.moveek.com/demo.jpg"><h1>Demo</h1>
        <div>90 phút · Action, Drama</div><div>Khởi chiếu 04/12/2026</div><div>T13</div>
        <p>Đây là một mô tả phim giả lập chỉ dành cho việc kiểm tra parser dữ liệu.</p>
        <h2>Thông tin phim</h2><dl><dt>Đạo diễn</dt><dd>Test Director</dd></dl>''','html.parser')
        movie = parse_movie(soup,'moveek','https://moveek.com/phim/demo/','NOW_SHOWING')
        self.assertEqual(movie['genre'],'Action, Drama')
        self.assertEqual(movie['releaseDate'],'2026-12-04')
        self.assertEqual(movie['duration'],90)
        self.assertEqual(movie['ageRating'],'T13')

    def test_links(self):
        soup=BeautifulSoup('<a href="/phim/demo/?x=1">x</a><a href="/phim/demo/">x</a><a href="/phim/demo/lich-chieu/">x</a><a href="https://example.com/phim/x/">x</a>','html.parser')
        self.assertEqual(links(soup,'moveek','https://moveek.com/dang-chieu/'),['https://moveek.com/phim/demo/'])

    def test_date_duration(self):
        self.assertEqual(duration('PT1H45M'),105)
        self.assertIsNone(parse_date('31/02/2026'))
        self.assertIsNone(parse_date('04/12'))

if __name__ == '__main__':
    unittest.main()
