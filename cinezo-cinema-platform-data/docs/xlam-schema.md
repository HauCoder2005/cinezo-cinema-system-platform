# Schema thực tế của xLAM

Nguồn kiểm chứng: quét tuần tự **toàn bộ 60.000 dòng** trong `datasets/raw/xlam/xlam.parquet`, không gọi Hub. Dataset: `Salesforce/xlam-function-calling-60k`; revision ghi trong metadata Parquet: `26d14ebfe18b1f7b524bd39b404b50af5dc97866`.

| Thuộc tính | Giá trị |
|---|---:|
| Số dòng | 60.000 |
| Dung lượng Parquet | 30.040.257 byte (28,65 MiB) |
| Cache | `datasets/raw/xlam/xlam.parquet` |
| Số lần xuất hiện tham số trong tool definitions | 362.482 |
| Số giá trị `type` khác nhau | 30 |

## Schema và kiểu thực tế

```text
id: int64
query: string
answers: string
tools: string
```

Không thiếu hoặc thừa trường so với kỳ vọng `id`, `query`, `tools`, `answers`. Cả 60.000 dòng đều có kiểu Python tương ứng `int`, `str`, `str`, `str`; cả hai chuỗi JSON đều parse thành danh sách. Không thấy phần tử tool/answer sai dạng object, `parameters`/`arguments` sai dạng object, hoặc answer gọi tên tool không có trong danh sách tool của cùng mẫu. Đây là kết quả kiểm cấu trúc, chưa phải kiểm chất lượng đầy đủ của giai đoạn 3.

`tools` và `answers` là **chuỗi JSON**, không phải cột nested của Parquet. Sau `json.loads`:

```json
{
  "tools": [{
    "name": "live_giveaways_by_type",
    "description": "Retrieve live giveaways ...",
    "parameters": {
      "type": {"description": "The type of giveaways ...", "type": "str", "default": "game"}
    }
  }],
  "answers": [
    {"name": "live_giveaways_by_type", "arguments": {"type": "beta"}},
    {"name": "live_giveaways_by_type", "arguments": {"type": "game"}}
  ]
}
```

`parameters` của xLAM dùng **tên kiểu Python** và thuộc tính `default`, không phải JSON Schema. Hậu tố `, optional` xuất hiện trong chuỗi kiểu. Cần chuyển đổi có kiểm soát ở giai đoạn 3 trước khi đưa tool vào Qwen; `contracts/tools.yaml` của Cinezo sẽ dùng JSON Schema chuẩn.

## Ba mẫu đầu (đã rút gọn chuỗi dài)

| `id` | `query` | `tools` sau parse | `answers` sau parse | Ghi nhận |
|---:|---|---|---|---|
| 0 | Where can I find live giveaways for beta access and games? | `live_giveaways_by_type(type: str)` | Cùng hàm được gọi hai lần với `beta` và `game` | Nhiều lời gọi song song có thể cùng tên hàm. |
| 1 | I need to understand the details of the Ethereum blockchain ... | `peers(symbol: str)`, `web_chain_details(chain_slug: str)` | `web_chain_details(chain_slug="ethereum")` | `peers` là distractor; description của `web_chain_details` bằng `python`. |
| 2 | What is the T3MA for 'ETH/BTC' using a 1h interval ... | `t3ma(...)`, `stock_v2_get_profile(...)` | `t3ma(symbol="ETH/BTC", interval="1h", time_period=14)` | `stock_v2_get_profile` là distractor; `t3ma.v_factor` khai `int, optional` nhưng default là `0.7` (float). |

Toàn tập có **31.539** mẫu có hơn một lời gọi, **12.567** mẫu lặp tên hàm trong answers, và **36.247** mẫu có ít nhất một tool không được gọi. Các số này được tính theo từng dòng từ chuỗi JSON đã parse.

## Toàn bộ giá trị `parameters.*.type`

Tần suất là số lần giá trị xuất hiện trong mọi khai báo tham số, không phải số mẫu.

| Giá trị gốc | Tần suất |
|---|---:|
| `str` | 130.067 |
| `str, optional` | 70.623 |
| `int` | 67.509 |
| `int, optional` | 32.701 |
| `float` | 21.818 |
| `List[int]` | 7.865 |
| `List[float]` | 7.385 |
| `bool, optional` | 7.377 |
| `float, optional` | 4.143 |
| `list` | 2.179 |
| `List[List[int]]` | 1.553 |
| `List` | 1.500 |
| `List[Union[int, float]]` | 1.250 |
| `Tuple[float, float]` | 1.172 |
| `List[str]` | 1.055 |
| `Dict` | 988 |
| `List[List[float]]` | 770 |
| `Callable[[float], float]` | 593 |
| `set` | 572 |
| `List[Tuple[float, float]]` | 496 |
| `List[List[str]]` | 424 |
| `List[Tuple[int, int]]` | 226 |
| `bool` | 118 |
| `str, default='elonmusk'` | 36 |
| `str, optional, default 'London'` | 18 |
| `str, optional, default='20'` | 16 |
| `str, optional, default='fr-FR'` | 13 |
| `int, optional, default=100` | 13 |
| `str, optional, default='0'` | 1 |
| `str, optional, default='25'` | 1 |

Các kiểu `Tuple`, `Callable`, `set`, `Union` và chuỗi gắn `default` trực tiếp vào `type` cần quy tắc xử lý rõ ràng trong giai đoạn 3. Không được đoán kiểu chưa nhận diện được. Vấn đề mẫu đầu đã thấy không phải cá biệt: `t3ma.v_factor` có default float `0.7` trong **66** khai báo `int, optional`; description bằng `python` xuất hiện **192** lần.

## Theo dõi dữ liệu bằng DVC

DVC được khởi tạo bằng `dvc init --subdir` trong module data của monorepo. `datasets/raw/xlam.dvc` theo dõi thư mục raw xLAM gồm một file Parquet, tổng 30.040.257 byte. `datasets/raw/.gitignore` và `.gitignore` của module loại file Parquet khỏi Git; chỉ file mô tả `.dvc` cần được đưa vào Git khi có đợt commit được phê duyệt. `dvc status` báo dữ liệu cập nhật.

**Việc còn mở:** chưa cấu hình DVC remote, nên bản cache hiện chỉ có trên máy này và chưa có nơi chia sẻ/khôi phục qua `dvc push` hoặc `dvc pull`. Cần quyết định remote, quyền truy cập và chính sách lưu trữ trước khi cấu hình.
