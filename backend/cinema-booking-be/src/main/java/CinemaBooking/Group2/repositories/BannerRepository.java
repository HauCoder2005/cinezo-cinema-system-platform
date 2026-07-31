package CinemaBooking.Group2.repositories;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.mappers.BannerMapper;
import CinemaBooking.Group2.models.Banner;
import CinemaBooking.Group2.models.Banner.BannerPosition;
import CinemaBooking.Group2.ultis.StringValue;

@Repository
public class BannerRepository implements Icrud<Banner> {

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

    @Override
    public List<Banner> getAll(int limit, int offset) {
        return getAll();
    }
    @Override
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

    @Override
    public List<Banner> search(String key, int limit, int offset) {
        return search(key);
    }

    @Override
    public int create(Banner banner) {
        validateBanner(banner);

        return jdbcTemplate.update(
                INSERT_BANNER,
                banner.getTitle(),
                banner.getImageUrl(),
                banner.getLinkUrl(),
                banner.getPosition().name(),
                banner.getIsActive(),
                banner.getCreatedAt()
        );
    }

    @Override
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
                banner.getIsActive(),
                banner.getId()
        );
    }

    @Override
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

    public List<Banner> findByPosition(
            BannerPosition position,
            int limit
    ) {
        if (position == null || limit <= 0) {
            return List.of();
        }

        return jdbcTemplate.query(
                SELECT_BY_POSITION,
                BANNER_MAPPER,
                position.name(),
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
                true,
                limit
        );
    }

    /*
     * Giữ tạm các method cũ để những class đang gọi không bị lỗi compile.
     * Sau khi sửa toàn bộ nơi sử dụng, có thể xóa hai method này.
     */

    @Deprecated
    public List<Banner> findByLinkURL(String linkUrl) {
        return findByLinkUrl(linkUrl);
    }

    @Deprecated
    public List<Banner> findByLinkURL(String linkUrl, int limit) {
        return findByLinkUrl(linkUrl, limit);
    }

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
