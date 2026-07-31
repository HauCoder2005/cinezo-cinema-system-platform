package CinemaBooking.Group2.repositories.marketing;

import java.sql.PreparedStatement;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import CinemaBooking.Group2.repositories.Icrud;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.mappers.PostMapper;
import CinemaBooking.Group2.models.Post;

@Repository
public class PostRepository implements Icrud<Post> {

    private static final String TABLE_NAME = "post";

    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final int MAX_PAGE_SIZE = 100;
    private static final int DEFAULT_OFFSET = 0;

    private static final String SELECT_COLUMNS =
            "id, "
                    + "title, "
                    + "slug, "
                    + "excerpt, "
                    + "content, "
                    + "category, "
                    + "cover_url, "
                    + "is_published, "
                    + "published_at, "
                    + "created_at";

    private static final String BASE_SELECT =
            "SELECT " + SELECT_COLUMNS
                    + " FROM " + TABLE_NAME;

    private static final String PUBLISHED_CONDITION =
            " is_published = TRUE"
                    + " AND ("
                    + "published_at IS NULL"
                    + " OR published_at <= CURRENT_TIMESTAMP"
                    + ")";

    private static final String SELECT_ALL_PAGINATED =
            BASE_SELECT
                    + " ORDER BY created_at DESC"
                    + " LIMIT ? OFFSET ?";

    private static final String SELECT_ALL_PUBLISHED_PAGINATED =
            BASE_SELECT
                    + " WHERE" + PUBLISHED_CONDITION
                    + " ORDER BY "
                    + "COALESCE(published_at, created_at) DESC"
                    + " LIMIT ? OFFSET ?";

    private static final String SELECT_BY_ID =
            BASE_SELECT
                    + " WHERE id = ?";

    private static final String SELECT_PUBLISHED_BY_ID =
            BASE_SELECT
                    + " WHERE id = ?"
                    + " AND" + PUBLISHED_CONDITION;

    private static final String SELECT_BY_SLUG =
            BASE_SELECT
                    + " WHERE slug = ?";

    private static final String SELECT_PUBLISHED_BY_SLUG =
            BASE_SELECT
                    + " WHERE slug = ?"
                    + " AND" + PUBLISHED_CONDITION;

    private static final String SEARCH_ADMIN_PAGINATED =
            BASE_SELECT
                    + " WHERE LOWER(title) LIKE LOWER(?)"
                    + " OR LOWER(excerpt) LIKE LOWER(?)"
                    + " OR LOWER(category) LIKE LOWER(?)"
                    + " ORDER BY created_at DESC"
                    + " LIMIT ? OFFSET ?";

    private static final String SEARCH_PUBLISHED_PAGINATED =
            BASE_SELECT
                    + " WHERE" + PUBLISHED_CONDITION
                    + " AND ("
                    + "LOWER(title) LIKE LOWER(?)"
                    + " OR LOWER(excerpt) LIKE LOWER(?)"
                    + " OR LOWER(category) LIKE LOWER(?)"
                    + ")"
                    + " ORDER BY "
                    + "COALESCE(published_at, created_at) DESC"
                    + " LIMIT ? OFFSET ?";

    private static final String COUNT_ALL =
            "SELECT COUNT(*)"
                    + " FROM " + TABLE_NAME;

    private static final String COUNT_ALL_PUBLISHED =
            "SELECT COUNT(*)"
                    + " FROM " + TABLE_NAME
                    + " WHERE" + PUBLISHED_CONDITION;

    private static final String COUNT_SEARCH_ADMIN =
            "SELECT COUNT(*)"
                    + " FROM " + TABLE_NAME
                    + " WHERE LOWER(title) LIKE LOWER(?)"
                    + " OR LOWER(excerpt) LIKE LOWER(?)"
                    + " OR LOWER(category) LIKE LOWER(?)";

    private static final String COUNT_SEARCH_PUBLISHED =
            "SELECT COUNT(*)"
                    + " FROM " + TABLE_NAME
                    + " WHERE" + PUBLISHED_CONDITION
                    + " AND ("
                    + "LOWER(title) LIKE LOWER(?)"
                    + " OR LOWER(excerpt) LIKE LOWER(?)"
                    + " OR LOWER(category) LIKE LOWER(?)"
                    + ")";

    private static final String COUNT_BY_SLUG =
            "SELECT COUNT(*)"
                    + " FROM " + TABLE_NAME
                    + " WHERE slug = ?";

    private static final String COUNT_BY_SLUG_EXCLUDING_ID =
            "SELECT COUNT(*)"
                    + " FROM " + TABLE_NAME
                    + " WHERE slug = ?"
                    + " AND id <> ?";

    private static final String INSERT_POST =
            "INSERT INTO " + TABLE_NAME + " ("
                    + "title, "
                    + "slug, "
                    + "excerpt, "
                    + "content, "
                    + "category, "
                    + "cover_url, "
                    + "is_published, "
                    + "published_at, "
                    + "created_at"
                    + ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";

    private static final String UPDATE_POST =
            "UPDATE " + TABLE_NAME
                    + " SET title = ?,"
                    + " slug = ?,"
                    + " excerpt = ?,"
                    + " content = ?,"
                    + " category = ?,"
                    + " cover_url = ?,"
                    + " is_published = ?,"
                    + " published_at = ?"
                    + " WHERE id = ?";

    private static final String UPDATE_STATUS =
            "UPDATE " + TABLE_NAME
                    + " SET is_published = ?,"
                    + " published_at = ?"
                    + " WHERE id = ?";

    private static final String DELETE_BY_ID =
            "DELETE FROM " + TABLE_NAME
                    + " WHERE id = ?";

    private static final PostMapper POST_MAPPER =
            new PostMapper();

    private final JdbcTemplate jdbcTemplate;

    public PostRepository(
            JdbcTemplate jdbcTemplate
    ) {
        this.jdbcTemplate = jdbcTemplate;
    }

    /**
     * Lấy danh sách bài viết có phân trang cho trang quản trị.
     */
    @Override
    public List<Post> getAll(
            int limit,
            int offset
    ) {
        Pagination pagination =
                normalizePagination(limit, offset);

        return jdbcTemplate.query(
                SELECT_ALL_PAGINATED,
                POST_MAPPER,
                pagination.limit(),
                pagination.offset()
        );
    }

    /**
     * Tìm bài viết theo ID.
     */
    @Override
    public Optional<Post> findById(
            int id
    ) {
        if (id <= 0) {
            return Optional.empty();
        }

        return jdbcTemplate.query(
                        SELECT_BY_ID,
                        POST_MAPPER,
                        id
                )
                .stream()
                .findFirst();
    }

    /**
     * Tìm kiếm bài viết có phân trang cho trang quản trị.
     */
    @Override
    public List<Post> search(
            String key,
            int limit,
            int offset
    ) {
        Pagination pagination =
                normalizePagination(limit, offset);

        if (key == null || key.isBlank()) {
            return getAll(
                    pagination.limit(),
                    pagination.offset()
            );
        }

        String searchValue =
                createSearchValue(key);

        return jdbcTemplate.query(
                SEARCH_ADMIN_PAGINATED,
                POST_MAPPER,
                searchValue,
                searchValue,
                searchValue,
                pagination.limit(),
                pagination.offset()
        );
    }

    /**
     * Tạo bài viết và trả về ID vừa được sinh.
     */
    @Override
    public int create(
            Post post
    ) {
        if (post == null) {
            return 0;
        }

        KeyHolder keyHolder =
                new GeneratedKeyHolder();

        int affectedRows =
                jdbcTemplate.update(
                        connection -> {
                            PreparedStatement statement =
                                    connection.prepareStatement(
                                            INSERT_POST,
                                            Statement.RETURN_GENERATED_KEYS
                                    );

                            return bindInsertParameters(
                                    statement,
                                    post
                            );
                        },
                        keyHolder
                );

        if (affectedRows != 1) {
            return 0;
        }

        Number generatedId =
                keyHolder.getKey();

        return generatedId != null
                ? generatedId.intValue()
                : 0;
    }

    /**
     * Cập nhật toàn bộ thông tin bài viết.
     */
    @Override
    public int update(
            Post post
    ) {
        if (
                post == null
                        || post.getId() == null
                        || post.getId() <= 0
        ) {
            return 0;
        }

        return jdbcTemplate.update(
                UPDATE_POST,
                post.getTitle(),
                normalizeSlug(post.getSlug()),
                post.getExcerpt(),
                post.getContent(),
                post.getCategory(),
                post.getCoverUrl(),
                post.isPublished(),
                toTimestampOrNull(
                        post.getPublishedAt()
                ),
                post.getId()
        );
    }

    /**
     * Xóa bài viết theo ID.
     */
    @Override
    public int delete(
            int id
    ) {
        if (id <= 0) {
            return 0;
        }

        return jdbcTemplate.update(
                DELETE_BY_ID,
                id
        );
    }

    /**
     * Tìm bài viết theo slug cho trang quản trị.
     */
    public Optional<Post> findBySlug(
            String slug
    ) {
        String normalizedSlug =
                normalizeSlug(slug);

        if (normalizedSlug == null) {
            return Optional.empty();
        }

        return jdbcTemplate.query(
                        SELECT_BY_SLUG,
                        POST_MAPPER,
                        normalizedSlug
                )
                .stream()
                .findFirst();
    }

    /**
     * Lấy danh sách bài viết công khai có phân trang.
     */
    public List<Post> findAllPublished(
            int limit,
            int offset
    ) {
        Pagination pagination =
                normalizePagination(limit, offset);

        return jdbcTemplate.query(
                SELECT_ALL_PUBLISHED_PAGINATED,
                POST_MAPPER,
                pagination.limit(),
                pagination.offset()
        );
    }

    /**
     * Tìm bài viết công khai theo ID.
     */
    public Optional<Post> findPublishedById(
            int id
    ) {
        if (id <= 0) {
            return Optional.empty();
        }

        return jdbcTemplate.query(
                        SELECT_PUBLISHED_BY_ID,
                        POST_MAPPER,
                        id
                )
                .stream()
                .findFirst();
    }

    /**
     * Tìm bài viết công khai theo slug.
     */
    public Optional<Post> findPublishedBySlug(
            String slug
    ) {
        String normalizedSlug =
                normalizeSlug(slug);

        if (normalizedSlug == null) {
            return Optional.empty();
        }

        return jdbcTemplate.query(
                        SELECT_PUBLISHED_BY_SLUG,
                        POST_MAPPER,
                        normalizedSlug
                )
                .stream()
                .findFirst();
    }

    /**
     * Tìm kiếm bài viết công khai có phân trang.
     */
    public List<Post> searchPublished(
            String keyword,
            int limit,
            int offset
    ) {
        Pagination pagination =
                normalizePagination(limit, offset);

        if (
                keyword == null
                        || keyword.isBlank()
        ) {
            return findAllPublished(
                    pagination.limit(),
                    pagination.offset()
            );
        }

        String searchValue =
                createSearchValue(keyword);

        return jdbcTemplate.query(
                SEARCH_PUBLISHED_PAGINATED,
                POST_MAPPER,
                searchValue,
                searchValue,
                searchValue,
                pagination.limit(),
                pagination.offset()
        );
    }

    /**
     * Đếm toàn bộ bài viết cho trang quản trị.
     */
    public long countAll() {
        return queryForLong(
                COUNT_ALL
        );
    }

    /**
     * Đếm kết quả tìm kiếm cho trang quản trị.
     */
    public long countSearch(
            String keyword
    ) {
        if (
                keyword == null
                        || keyword.isBlank()
        ) {
            return countAll();
        }

        String searchValue =
                createSearchValue(keyword);

        Long count =
                jdbcTemplate.queryForObject(
                        COUNT_SEARCH_ADMIN,
                        Long.class,
                        searchValue,
                        searchValue,
                        searchValue
                );

        return count != null
                ? count
                : 0L;
    }

    /**
     * Đếm toàn bộ bài viết công khai.
     */
    public long countAllPublished() {
        return queryForLong(
                COUNT_ALL_PUBLISHED
        );
    }

    /**
     * Đếm kết quả tìm kiếm bài viết công khai.
     */
    public long countSearchPublished(
            String keyword
    ) {
        if (
                keyword == null
                        || keyword.isBlank()
        ) {
            return countAllPublished();
        }

        String searchValue =
                createSearchValue(keyword);

        Long count =
                jdbcTemplate.queryForObject(
                        COUNT_SEARCH_PUBLISHED,
                        Long.class,
                        searchValue,
                        searchValue,
                        searchValue
                );

        return count != null
                ? count
                : 0L;
    }

    /**
     * Kiểm tra slug đã tồn tại hay chưa.
     */
    public boolean existsBySlug(
            String slug
    ) {
        String normalizedSlug =
                normalizeSlug(slug);

        if (normalizedSlug == null) {
            return false;
        }

        Integer count =
                jdbcTemplate.queryForObject(
                        COUNT_BY_SLUG,
                        Integer.class,
                        normalizedSlug
                );

        return count != null
                && count > 0;
    }

    /**
     * Kiểm tra slug có trùng với bài viết khác khi cập nhật hay không.
     */
    public boolean existsBySlugExcludingId(
            String slug,
            int currentPostId
    ) {
        String normalizedSlug =
                normalizeSlug(slug);

        if (
                normalizedSlug == null
                        || currentPostId <= 0
        ) {
            return false;
        }

        Integer count =
                jdbcTemplate.queryForObject(
                        COUNT_BY_SLUG_EXCLUDING_ID,
                        Integer.class,
                        normalizedSlug,
                        currentPostId
                );

        return count != null
                && count > 0;
    }

    /**
     * Cập nhật riêng trạng thái xuất bản.
     */
    public int updateStatus(
            int id,
            boolean published,
            LocalDateTime publishedAt
    ) {
        if (id <= 0) {
            return 0;
        }

        return jdbcTemplate.update(
                UPDATE_STATUS,
                published,
                toTimestampOrNull(
                        publishedAt
                ),
                id
        );
    }

    /**
     * Gán tham số cho câu lệnh tạo bài viết.
     */
    private static PreparedStatement bindInsertParameters(
            PreparedStatement statement,
            Post post
    ) throws SQLException {
        statement.setString(
                1,
                post.getTitle()
        );

        statement.setString(
                2,
                normalizeSlug(
                        post.getSlug()
                )
        );

        statement.setString(
                3,
                post.getExcerpt()
        );

        statement.setString(
                4,
                post.getContent()
        );

        statement.setString(
                5,
                post.getCategory()
        );

        statement.setString(
                6,
                post.getCoverUrl()
        );

        statement.setBoolean(
                7,
                post.isPublished()
        );

        setNullableTimestamp(
                statement,
                8,
                post.getPublishedAt()
        );

        LocalDateTime createdAt =
                post.getCreatedAt() != null
                        ? post.getCreatedAt()
                        : LocalDateTime.now();

        statement.setTimestamp(
                9,
                Timestamp.valueOf(createdAt)
        );

        return statement;
    }

    /**
     * Chuyển LocalDateTime thành Timestamp.
     */
    private static Timestamp toTimestampOrNull(
            LocalDateTime value
    ) {
        return value != null
                ? Timestamp.valueOf(value)
                : null;
    }

    /**
     * Gán LocalDateTime nullable vào PreparedStatement.
     */
    private static void setNullableTimestamp(
            PreparedStatement statement,
            int parameterIndex,
            LocalDateTime value
    ) throws SQLException {
        if (value == null) {
            statement.setNull(
                    parameterIndex,
                    Types.TIMESTAMP
            );

            return;
        }

        statement.setTimestamp(
                parameterIndex,
                Timestamp.valueOf(value)
        );
    }

    /**
     * Chuẩn hóa tham số phân trang.
     */
    private static Pagination normalizePagination(
            int limit,
            int offset
    ) {
        int safeLimit;

        if (limit <= 0) {
            safeLimit = DEFAULT_PAGE_SIZE;
        } else {
            safeLimit = Math.min(
                    limit,
                    MAX_PAGE_SIZE
            );
        }

        int safeOffset =
                Math.max(
                        offset,
                        DEFAULT_OFFSET
                );

        return new Pagination(
                safeLimit,
                safeOffset
        );
    }

    /**
     * Chuẩn hóa slug trước khi lưu hoặc truy vấn.
     */
    private static String normalizeSlug(
            String slug
    ) {
        if (
                slug == null
                        || slug.isBlank()
        ) {
            return null;
        }

        return slug
                .trim()
                .toLowerCase(Locale.ROOT);
    }

    /**
     * Tạo giá trị tìm kiếm cho toán tử LIKE.
     */
    private static String createSearchValue(
            String keyword
    ) {
        return "%"
                + keyword.trim()
                + "%";
    }

    /**
     * Thực thi truy vấn đếm.
     */
    private long queryForLong(
            String sql
    ) {
        Long count =
                jdbcTemplate.queryForObject(
                        sql,
                        Long.class
                );

        return count != null
                ? count
                : 0L;
    }

    private record Pagination(
            int limit,
            int offset
    ) {
    }
}
