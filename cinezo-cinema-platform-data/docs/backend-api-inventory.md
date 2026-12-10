# Kiểm kê API backend phục vụ thiết kế tool

Nguồn: controller trong `cinezo-cinema-platform-backend/src/main/java/com/cinezo/controllers/{client,admin}`, request/response DTO, `SecurityConfig`, và các service được controller gọi. Đây là **mã nguồn hiện có**, không xác nhận runtime/deployment. `public` nghĩa là `permitAll`; các tên vai trò còn lại là authority trong `SecurityConfig`. Đường dẫn không có rule riêng chịu `anyRequest().authenticated()`.

| Method | Path | Tham số / body đọc từ code | Response DTO / payload | Quyền theo SecurityConfig và annotation | Ghi chú |
|---|---|---|---|---|---|
| GET | `/api/public/movies` | `page`, `perPage`, `title?`, `genre?`, `status?` | `ApiResponse<List<MoviePublicDtos>>` + meta | public | `MoviePublicController`; enum `MovieGenre`, `MovieStatus`. |
| GET | `/api/public/movie-detail/{id}` | `id` | `ApiResponse<MovieDetailDtos>` | public | 404 khi không có phim. |
| GET | `/api/public/movies/status` | — | `ApiResponse<List<MovieCardtos>>` | public | Phim sắp/đang chiếu, không phải ranking thịnh hành. |
| GET | `/api/public/{movieId}/cinemas-showtimes` và 3 alias | `movieId`, `cinemaId?`; alias `/api/public/cinemas-with-showtimes` dùng `movieId?` query | `List<MovieWithShowtimesDtos>` | public | `MoviePublicController` gọi `ShowtimeService`; cần movie ID hiệu lực. |
| GET | `/api/public/movies/related` | `genre`, `limit?` | `List<RelatedMovieItemDtos>` | public | Phim liên quan, không phải thịnh hành. |
| GET | `/api/public/banner` | — | `ApiResponse<List<BannerResponseDTO>>` | public | `HomeController`. |
| GET | `/api/public/banner/{id}` | `id` | `ApiResponse<Banner>` | public | `HomeController`. |
| GET | `/api/banner/get` | `position`, `count` | `ApiResponse<List<BannerResponseDTO>>` | authenticated | Không nằm dưới `/api/public/**`. |
| GET | `/api/showtimes/public` và `/` | `cinemaId`, `date` (`yyyy-MM-dd`), `movieId?` | `List<MovieShowtimeGroupDtos>` | public | `ShowtimeController`; ngày sai trả chuỗi lỗi. |
| GET | `/api/showtimes/{id}/seats` | `id` | `ShowtimeSeatResponseDTO` | public | `SeatController`, `ShowtimeService.getSeatMap`. |
| GET | `/api/showtimes-seat/{id}` | `id` | `ApiResponse<ShowtimeDetailDtos>` | public | `ShowtimeSeatMapController`; chi tiết suất chiếu và ghế. |
| POST | `/api/booking/hold-seat` | `HoldSeatRequestDTO(showtimeId, seatIds)` | `HoldSeatResponseDTO` | authenticated | **Ghi dữ liệu**; không làm tool. |
| POST | `/api/booking/release-seat` | `ReleaseSeatRequestDTO(showtimeId, seatIds)` | `ReleaseSeatResponseDTO` | authenticated | **Ghi dữ liệu**; không làm tool. |
| POST | `/api/bookings/calculate` | `BookingCalculateRequest(showtimeId, seatIds, combos, products, voucherCode)` | `BookingCalculateResponse` | authenticated | `BookingController`; chỉ tính giá, không tạo đơn. |
| POST | `/api/bookings/create` | `BookingCreateRequest(userId, showtimeId, seatIds, combos, products, voucherCode, paymentMethod, bankCode)` | `BookingCreateResponse` | authenticated | **Ghi dữ liệu**; `userId` body bị bỏ qua, chủ đơn lấy principal. Không làm tool. |
| GET | `/api/bookings/detail/{bookingCode}` | `bookingCode` | `ApiResponse<BookingDetailResponse>` | authenticated | Controller gọi `getMyBookingByCode` theo principal. |
| GET | `/api/bookings/hold-detail/{bookingCode}` | `bookingCode` | `ApiResponse<BookingHoldDetailResponse>` | authenticated | Chỉ xem đơn của chính caller. |
| GET | `/api/concessions`, `/api/public/combo` | `page`, `perPage?`, `size?`, `filterType?` | `ApiResponse<List<ConcessionItemResponseDTO>>` + meta | public | `ComboController`; `/api/public/combo` cũng thuộc public rule. |
| GET | `/api/public/combo/{id}` | `id` | `ComboResponseDTO` | public | Chi tiết combo. |
| GET | `/api/products` | — | `ApiResponse<List<ProductResponseDTO>>` | ADMIN, MANAGER, STAFF | Không public theo `SecurityConfig`. |
| GET | `/api/products/{id}` | `id` | `ApiResponse<ProductResponseDTO>` | ADMIN, MANAGER, STAFF | Không public theo `SecurityConfig`. |
| GET | `/api/vouchers/check` | `code`, `price` | `ApiResponse<VoucherPricing.Quote>` | public | Kiểm mã giảm giá với giá đầu vào; không dùng làm giá authoritative. |
| GET | `/api/vouchers/offers` | — | `ApiResponse<List<VoucherService.Offer>>` | public | Danh sách ưu đãi. |
| GET | `/api/public/cinemas` | `page`, `perPage`, `search?` | `ApiResponse<List<CinemaResponseDTO>>` + meta | public | `CinemaController`; chỉ rạp hoạt động. |
| GET | `/api/cinemas` | `page`, `perPage`, `search?` | `ApiResponse<List<CinemaResponseDTO>>` + meta | ADMIN, MANAGER (`@PreAuthorize`) | Gồm rạp ngừng hoạt động. |
| POST | `/api/cinemas` | multipart `CinemaRequestDTO` | `ApiResponse<CinemaResponseDTO>` | ADMIN (`@PreAuthorize`) | Ghi dữ liệu; không làm tool. |
| PUT | `/api/cinemas/{id}` | `id`, multipart `CinemaRequestDTO` | `ApiResponse<CinemaResponseDTO>` | ADMIN, MANAGER | Ghi dữ liệu; không làm tool. |
| POST | `/api/cinemas/{id}/upload-image` | `id`, multipart `UploadImageRequestDTO` | `ApiResponse<String>` | ADMIN, MANAGER | Ghi dữ liệu; không làm tool. |
| DELETE | `/api/cinemas/{id}` | `id` | `ApiResponse<String>` | ADMIN, MANAGER | Deactivate; không làm tool. |
| PUT | `/api/cinemas/{id}/activate` | `id` | `ApiResponse<String>` | ADMIN, MANAGER | Ghi dữ liệu; không làm tool. |
| GET | `/api/admin/dashboard`, `/overview`, `/reports/revenue` | `startDate?`, `endDate?`, `cinemaId?`, `movieId?` | `ApiResponse<RevenueReportResponseDTO>` | ADMIN, MANAGER | `DashboardService` trả summary, daily revenue, movie/cinema ranking. Manager truyền `cinemaId` tùy ý chưa được service kiểm scope; xem phần rủi ro. |
| GET | `/api/admin/dashboard/reports/movie-options` | `cinemaId?` | `ApiResponse<List<ReportMovieOptionDTO>>` | ADMIN, MANAGER | Cùng `DashboardService.resolveScope`. |
| GET | `/api/admin/invoices` | `keyword?`, `status?`, `startDate?`, `endDate?`, `cinemaId?`, `page`, `perPage` | `PageResponse<InvoiceListResponse>` | ADMIN, MANAGER | `InvoiceController`; kiểm scope thực tế ở `InvoiceService` cần xác minh trước khi dùng tool. |
| GET | `/api/admin/invoices/{bookingCode}` | `bookingCode` | `ApiResponse<InvoiceResponse>` | ADMIN, MANAGER, STAFF | Có `assertCanAccessTicketSelling` và `getInvoiceByBookingCodeWithAuth`. |
| GET | `/api/admin/bookings/{code}` | `code` | `ApiResponse<BookingDetailResponse>` | ADMIN, MANAGER | `BookingAdminController`; không có method-level scope check trong controller. |
| POST | `/api/admin/bookings/walk-in` | `WalkInBookingRequest` | `ApiResponse<WalkInBookingResponse>` | ADMIN, MANAGER, STAFF | Ghi dữ liệu; có `assertCanAccessTicketSelling`; không làm tool. |
| POST | `/api/tickets/print` | `PrintTicketRequest(bookingCode, ticketCodes?)` | `ApiResponse<PrintTicketResponse>` | ADMIN, MANAGER, STAFF | Ghi trạng thái in vé; không làm tool. |
| GET | `/api/movies` | `page`, `perPage`, `title?`, `genre?` | `ApiResponse<List<MoviePublicDtos>>` + meta | ADMIN, MANAGER, STAFF | `MovieController` danh sách quản trị. |
| POST | `/api/movies/create-movies` | multipart `MovieCreateDtos` | `ApiResponse<MovieDetailDtos>` | ADMIN, MANAGER (`@PreAuthorize`) | Ghi dữ liệu; không làm tool. |
| PUT | `/api/movies/edit-movie/{id}` | `id`, multipart `MovieEditDtos` | `ApiResponse<MovieDetailDtos>` | ADMIN, MANAGER | Ghi dữ liệu; không làm tool. |
| DELETE | `/api/movies/delete-movies/{id}` | `id` | `ApiResponse<Boolean>` | ADMIN, MANAGER | Ghi dữ liệu; không làm tool. |
| GET | `/api/rooms` | `cinemaId?`, `status?` | `ApiResponse<List<RoomResponseDTO>>` | ADMIN, MANAGER, STAFF | `RoomController`. |
| GET | `/api/cinemas/{cinemaId}/rooms` | `cinemaId` | `ApiResponse<List<RoomResponseDTO>>` | ADMIN, MANAGER, STAFF | `RoomController`. |
| GET | `/api/rooms/{id}` | `id` | `ApiResponse<RoomResponseDTO>` | ADMIN, MANAGER, STAFF | `RoomController`. |
| GET | `/api/rooms/client/{id}`, `/api/client/rooms/{id}` | `id` | `ApiResponse<RoomDetailDTO>` | ADMIN, MANAGER, STAFF / authenticated | Alias thứ hai chỉ chịu fallback authenticated. |
| POST | `/api/rooms` | `RoomRequestDTO` | `ApiResponse<RoomResponseDTO>` | ADMIN (`@PreAuthorize`) | Ghi dữ liệu; không làm tool. |
| PUT | `/api/rooms/{id}` | `id`, `RoomRequestDTO` | `ApiResponse<RoomResponseDTO>` | ADMIN | Ghi dữ liệu; không làm tool. |
| PUT | `/api/rooms/{id}/seat-layout` | `id`, `SeatLayoutUpdateDTO` | `ApiResponse<RoomResponseDTO>` | ADMIN | Ghi dữ liệu; không làm tool. |
| DELETE | `/api/rooms/{id}` | `id` | `ApiResponse<Void>` | ADMIN | Ghi dữ liệu; không làm tool. |
| PATCH | `/api/rooms/{id}/status` | `id`, body `{status:int}` | `ApiResponse<Void>` | ADMIN | Ghi dữ liệu; không làm tool. |

## Rủi ro phân quyền cần xử lý trước khi gọi tool business

`DashboardService.resolveScope(authentication, requestedCinemaId)` dùng rạp được phân công cho MANAGER **chỉ khi `requestedCinemaId == null`**. Khi tham số khác null, service trả luôn ID được request. Vì vậy các tool business có `branch_id` được đánh dấu `needs_change`, dù API báo cáo doanh thu đã tồn tại. Tool executor phải lấy principal từ trusted context và buộc `branch_id` nằm trong phạm vi rạp được phép. Đây là phát hiện từ source; chưa chạy khai thác runtime.
