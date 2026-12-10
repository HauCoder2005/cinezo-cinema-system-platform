package com.cinezo.repositories.content;



import java.util.List;
import java.util.Objects;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cinezo.mappers.BannerMapper;
import com.cinezo.models.Banner;
import com.cinezo.models.Banner.BannerPosition;
import com.cinezo.ultis.StringValue;

@Repository
public class BannerRepository {

    private static final String TABLE_NAME = StringValue.tbl_banner;

    private static final String SELECT_COLUMNS =
            "id, title, image_url, link_url, position, is_active, created_at";

    private static final String BASE_SELECT =
            "SELECT " + SELECT_COLUMNS + " FROM " + TABLE_NAME;

    private static final String SELECT_ALL =
            BASE_SELECT + " ORDER BY created_at DESC";

    private static final String SELECT_BY_ID =
            BASE_SELECT + " WHERE id = ?";

    private static final String SEARCH_BY_KEYWORD =
            BASE_SELECT
                    + " WHERE LOWER(title) LIKE LOWER(?)"
                    + " OR LOWER(link_url) LIKE LOWER(?)"
                    + " ORDER BY created_at DESC";

    private static final String INSERT_BANNER =
            "INSERT INTO " + TABLE_NAME
                    + " (title, image_url, link_url, position, is_active, created_at)"
                    + " VALUES (?, ?, ?, ?, ?, ?)";

    private static final String UPDATE_BANNER =
            "UPDATE " + TABLE_NAME
                    + " SET title = ?,"
                    + " image_url = ?,"
                    + " link_url = ?,"
                    + " position = ?,"
                    + " is_active = ?"
                    + " WHERE id = ?";

    private static final String DELETE_BY_ID =
            "DELETE FROM " + TABLE_NAME + " WHERE id = ?";

    private static final String SELECT_BY_LINK_URL =
            BASE_SELECT
                    + " WHERE link_url = ?"
                    + " ORDER BY created_at DESC";

    private static final String SELECT_BY_LINK_URL_WITH_LIMIT =
            BASE_SELECT
                    + " WHERE link_url = ?"
                    + " ORDER BY created_at DESC"
                    + " LIMIT ?";

    private static final String SELECT_BY_POSITION =
            BASE_SELECT
                    + " WHERE position = ?"
                    + " ORDER BY created_at DESC"
                    + " LIMIT ?";

    private static final String SELECT_ACTIVE_BY_POSITION =
            BASE_SELECT
                    + " WHERE position = ?"
                    + " AND is_active = ?"
                    + " ORDER BY created_at DESC"
                    + " LIMIT ?";

    private static final BannerMapper BANNER_MAPPER = new BannerMapper();

    private final JdbcTemplate jdbcTemplate;

    public BannerRepository(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

        public List<Banner> getAll() {
        return jdbcTemplate.query(
                SELECT_ALL,
                BANNER_MAPPER
        );
    }

    public List<Banner> getAll(int limit, int offset) {
        return getAll();
    }
    public Optional<Banner> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private Banner findByIdValue(int id) {
        return jdbcTemplate.query(
                        SELECT_BY_ID,
                        BANNER_MAPPER,
                        id
                )
                .stream()
                .findFirst()
                .orElse(null);
    }

        public List<Banner> search(String key) {
        if (key == null || key.isBlank()) {
            return getAll();
        }

        String keyword = "%" + key.trim() + "%";

        return jdbcTemplate.query(
                SEARCH_BY_KEYWORD,
                BANNER_MAPPER,
                keyword,
                keyword
        );
    }

    public List<Banner> search(String key, int limit, int offset) {
        return search(key);
    }

    public int create(Banner banner) {
        validateBanner(banner);

        return jdbcTemplate.update(
                INSERT_BANNER,
                banner.getTitle(),
                banner.getImageUrl(),
                banner.getLinkUrl(),
                banner.getPosition().name(),
                Boolean.TRUE.equals(banner.getIsActive()) ? 1 : 0,
                banner.getCreatedAt()
        );
    }

    public int update(Banner banner) {
        validateBanner(banner);

        if (banner.getId() <= 0) {
            throw new IllegalArgumentException(
                    "ID banner phải lớn hơn 0 khi cập nhật"
            );
        }

        return jdbcTemplate.update(
                UPDATE_BANNER,
                banner.getTitle(),
                banner.getImageUrl(),
                banner.getLinkUrl(),
                banner.getPosition().name(),
                Boolean.TRUE.equals(banner.getIsActive()) ? 1 : 0,
                banner.getId()
        );
    }

    public int delete(int id) {
        if (id <= 0) {
            return 0;
        }

        return jdbcTemplate.update(
                DELETE_BY_ID,
                id
        );
    }

    public List<Banner> findByLinkUrl(String linkUrl) {
        if (linkUrl == null || linkUrl.isBlank()) {
            return List.of();
        }

        return jdbcTemplate.query(
                SELECT_BY_LINK_URL,
                BANNER_MAPPER,
                linkUrl.trim()
        );
    }

    public List<Banner> findByLinkUrl(String linkUrl, int limit) {
        if (linkUrl == null || linkUrl.isBlank() || limit <= 0) {
            return List.of();
        }

        return jdbcTemplate.query(
                SELECT_BY_LINK_URL_WITH_LIMIT,
                BANNER_MAPPER,
                linkUrl.trim(),
                limit
        );
    }

    /**
     * Lấy banner đang hoạt động để hiển thị ngoài trang người dùng.
     */
    public List<Banner> findActiveByPosition(
            BannerPosition position,
            int limit
    ) {
        if (position == null || limit <= 0) {
            return List.of();
        }

        return jdbcTemplate.query(
                SELECT_ACTIVE_BY_POSITION,
                BANNER_MAPPER,
                position.name(),
                1,
                limit
        );
    }

    /*
     * Giữ tạm các method cũ để những class đang gọi không bị lỗi compile.
     * Sau khi sửa toàn bộ nơi sử dụng, có thể xóa hai method này.
     */

    private void validateBanner(Banner banner) {
        Objects.requireNonNull(
                banner,
                "Banner không được null"
        );

        Objects.requireNonNull(
                banner.getPosition(),
                "Vị trí banner không được null"
        );
    }
}
