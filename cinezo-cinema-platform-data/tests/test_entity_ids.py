import pytest

from cinezo_data.models import Agent, DataOrigin, Message, Sample
from cinezo_data.quality import NoEntityIdInQuery


@pytest.mark.parametrize(
    ("text", "passed"),
    [
        ("Lọc suất tối ở chi nhánh 3 cho thể loại kinh dị", False),
        ("rap 3 sau 18h co phim ko", False),
        ("mo thong tin phim id 101", False),
        ("bao gia ghe a1 a2 kem combo caramel suat 459 rap go vap", False),
        ("rạp số 3 có phim gì", False),
        ("Tìm lịch chi nhánh 3.", False),
        ("ghế 43 giá sao", False),
        ("combo mã 4", False),
        ("Tối q7 có suất 19h30 ngày 12/12 dưới 100.000 không?", True),
        ("2 vé, 1 combo và ghế A1 A2, dùng mã 2026SALE", True),
        ("Áp mã 12345 cho hai vé lúc 19:30", True),
        ("Suất 19 giờ ở Quận 7 có hai ghế cạnh nhau không?", True),
    ],
)
def test_query_allows_business_numbers_but_rejects_entity_ids(text: str, passed: bool) -> None:
    sample = Sample(
        sample_id="demo.001",
        scenario_id="demo",
        agent=Agent.CUSTOMER,
        category="single_tool",
        data_origin=DataOrigin.CINEZO_SCENARIO,
        language="vi",
        messages=(Message(role="user", content=text),),
        tools=(),
        expected_calls=(),
    )
    assert NoEntityIdInQuery().check(sample).passed is passed
