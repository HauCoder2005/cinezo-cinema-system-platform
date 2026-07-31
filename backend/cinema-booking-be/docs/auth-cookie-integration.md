# Hướng Dẫn Tích Hợp Frontend Next.js với Mechanism Refresh Token & HttpOnly Cookie Authentication

Tài liệu này hướng dẫn cách frontend Next.js tích hợp với hệ thống xác thực mới của Cinema Booking Backend sử dụng **HttpOnly Cookie** và **Refresh Token Rotation**.

---

## 1. Tổng quan Kiến Trúc Xác Thực

| Đặc tính | Access Token | Refresh Token | CSRF Token |
| :--- | :--- | :--- | :--- |
| **Loại Token** | JWT | Chuỗi ngẫu nhiên (Opaque Token, Base64 URL-safe) | Chuỗi ngẫu nhiên |
| **Lưu trữ phía Client** | `HttpOnly Cookie` (`access_token`) | `HttpOnly Cookie` (`refresh_token`) | Cookie (`XSRF-TOKEN`, `HttpOnly=false`) |
| **Lưu trữ phía Backend** | Không lưu (stateless) | `SHA-256 Hash` trong DB (`refresh_tokens`) | Không lưu |
| **Thời hạn** | 15 phút | 7 ngày | Theo phiên làm việc |
| **Phạm vi (Path)** | `/` | `/api/auth` | `/` |
| **JavaScript đọc được** | **Không** | **Không** | **Có** |

---

## 2. Vì Sao Dự Án Sử Dụng HttpOnly Cookie Thay Vì localStorage

### So Sánh Giải Pháp Lưu Trữ

| Tiêu chí | `localStorage` | `HttpOnly Cookie` |
| :--- | :--- | :--- |
| **JavaScript truy cập được** | Có | **Không** |
| **Nguy cơ mất token qua XSS** | **Rất Cao** (kẻ tấn công đọc trực tiếp) | **Giảm đáng kể** (JavaScript không đọc được token) |
| **Tự động gửi theo Request** | Không (phải chèn Authorization header) | **Có** (Trình duyệt tự động đính kèm) |
| **Cần bảo vệ CSRF** | Thấp hơn | **Bắt buộc** (`CookieCsrfTokenRepository`) |
| **Frontend quản lý token** | Phải tự lưu, lấy và chèn token | **Không cần lưu hay quản lý chuỗi token** |
| **Xoay vòng Refresh Token** | Phụ thuộc client gửi token cũ | **Tự động & Bảo mật hơn với Cookie Path Scope** |

### Giải Thích Chi Tiết An Ninh

1. **Kháng Lỗ Hổng XSS:** Phân đoạn token nguy hiểm nhất (Refresh Token có thời hạn 7 ngày) được cô lập trong `HttpOnly Cookie`. Ngay cả khi trang web bị chèn mã độc JavaScript (XSS), kẻ tấn công **không thể đọc được chuỗi token** để đánh cắp session.
2. **Cơ chế Token Rotation & Revocation:** Mỗi lần gọi `POST /api/auth/refresh`, refresh token cũ bị vô hiệu hóa (revoked) và một refresh token mới được sinh ra. Nếu refresh token cũ bị kẻ gian dùng lại, hệ thống sẽ phát hiện nỗ lực tái sử dụng (Reuse Detection) và ngay lập tức thu hồi **toàn bộ** refresh token của người dùng đó.
3. **Phòng Tránh CSRF:** Do trình duyệt tự động gửi Cookie, backend kích hoạt CSRF protection với Cookie `XSRF-TOKEN` (HttpOnly=false). Client đọc header `X-XSRF-TOKEN` từ cookie và gửi kèm trong các request thay đổi dữ liệu (POST/PUT/DELETE).

---

## 3. Hướng Dẫn Tích Hợp Frontend (Axios / Fetch)

Phía Frontend **không cần** lưu hay truyền token trong `localStorage` hay `sessionStorage`.

### A. Cấu Hình Axios Client

```typescript
import axios from 'axios';

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080',
  withCredentials: true, // BẮT BUỘC: Đảm bảo trình duyệt tự động gửi và nhận HttpOnly cookies
});

// Chèn CSRF Token vào Header cho các request POST/PUT/DELETE
api.interceptors.request.use((config) => {
  const csrfToken = getCookie('XSRF-TOKEN');
  if (csrfToken && config.headers) {
    config.headers['X-XSRF-TOKEN'] = csrfToken;
  }
  return config;
});

// Helper đọc cookie phía Client
function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) return parts.pop()?.split(';').shift() || null;
  return null;
}
```

### B. Tự Động Refresh Token Khi Nhận HTTP 401

```typescript
let isRefreshing = false;
let failedQueue: Array<{ resolve: (value?: unknown) => void; reject: (reason?: any) => void }> = [];

const processQueue = (error: any = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Tránh loop vô tận khi endpoint /api/auth/refresh bị 401
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url?.includes('/api/auth/refresh')) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => api(originalRequest));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Tự động gọi endpoint Refresh. Trình duyệt tự gửi refresh_token cookie
        await api.post('/api/auth/refresh');
        processQueue(null);
        return api(originalRequest); // Thử lại request ban đầu đúng 1 lần
      } catch (refreshError) {
        processQueue(refreshError);
        // Xóa thông tin user phía frontend và điều hướng về trang đăng nhập
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
```

### C. Đăng Nhập (Login)

```typescript
export async function loginUser(email: string, password: string) {
  const response = await api.post('/api/auth/login', { email, password });
  // Backend tự động trả 2 header Set-Cookie: access_token và refresh_token (HttpOnly)
  return response.data;
}
```

### D. Đăng Xuất (Logout)

```typescript
export async function logoutUser() {
  await api.post('/api/auth/logout');
  // Backend tự động thu hồi token trong DB và gửi Set-Cookie xóa cả 2 cookie (Max-Age=0)
  if (typeof window !== 'undefined') {
    window.location.href = '/login';
  }
}
```

---

## 4. Mermaid Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as Client (Next.js)
    participant Browser as Browser
    participant API as Spring Boot API
    participant DB as Database (refresh_tokens)

    Note over User, DB: 1. Đăng nhập (Login)
    User->>Browser: Nhập email & password
    Browser->>API: POST /api/auth/login (withCredentials=true)
    API->>API: Xác thực mật khẩu
    API->>API: Sinh Access Token (JWT) & Refresh Token (Opaque Base64)
    API->>DB: Ghi SHA-256 Hash(refresh_token), expires_at
    API-->>Browser: HTTP 200 OK + Set-Cookie: access_token (HttpOnly, Path=/) + Set-Cookie: refresh_token (HttpOnly, Path=/api/auth)

    Note over User, DB: 2. Gọi API Nghiệp Vụ
    User->>Browser: Thực hiện thao tác (VD: Đặt vé)
    Browser->>API: GET /api/users/me (Tự động gửi Cookie: access_token)
    API->>API: JwtAuthFilter đọc Cookie access_token -> Đã xác thực
    API-->>Browser: Trả dữ liệu nghiệp vụ

    Note over User, DB: 3. Tự Động Refresh Khi Access Token Hết Hạn
    Browser->>API: GET /api/users/me (access_token hết hạn)
    API-->>Browser: HTTP 401 Unauthorized
    Browser->>API: POST /api/auth/refresh (Tự động gửi Cookie: refresh_token)
    API->>DB: Kiểm tra SHA-256 Hash(refresh_token) trong DB
    alt Token Hợp Lệ
        API->>DB: Thu hồi token cũ (set replaced_by), Lưu SHA-256 Hash token mới
        API-->>Browser: HTTP 200 OK + Set-Cookie: access_token mới + Set-Cookie: refresh_token mới
        Browser->>API: Retry GET /api/users/me với access_token mới
        API-->>Browser: HTTP 200 OK
    else Tái Sử Dụng Token Đã Thu Hồi (Reuse Detected)
        API->>DB: Thu hồi TOÀN BỘ refresh_tokens của User
        API-->>Browser: HTTP 401 Unauthorized (Yêu cầu đăng nhập lại)
    end

    Note over User, DB: 4. Đăng Xuất (Logout)
    User->>Browser: Bấm Đăng xuất
    Browser->>API: POST /api/auth/logout (Tự động gửi Cookie: refresh_token)
    API->>DB: UPDATE refresh_tokens SET revoked_at = NOW()
    API-->>Browser: HTTP 200 OK + Set-Cookie access_token (Max-Age=0) + Set-Cookie refresh_token (Max-Age=0)
```
