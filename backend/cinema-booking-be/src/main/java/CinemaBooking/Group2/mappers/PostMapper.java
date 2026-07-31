package CinemaBooking.Group2.mappers;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

import org.springframework.jdbc.core.RowMapper;

import CinemaBooking.Group2.dtos.marketing.CreatePostDTO;
import CinemaBooking.Group2.dtos.marketing.EditPostDTO;
import CinemaBooking.Group2.dtos.marketing.ResponsePostDTO;
import CinemaBooking.Group2.models.Post;

public class PostMapper implements RowMapper<Post> {

    /**
     * Chuyển một dòng dữ liệu từ bảng post thành model Post.
     */
    @Override
    public Post mapRow(
            ResultSet resultSet,
            int rowNumber
    ) throws SQLException {
        Post post = new Post();

        post.setId(
                resultSet.getInt("id")
        );

        post.setTitle(
                resultSet.getString("title")
        );

        post.setSlug(
                resultSet.getString("slug")
        );

        post.setExcerpt(
                resultSet.getString("excerpt")
        );

        post.setContent(
                resultSet.getString("content")
        );

        post.setCategory(
                resultSet.getString("category")
        );

        post.setCoverUrl(
                resultSet.getString("cover_url")
        );

        /*
         * MySQL TINYINT(1):
         * 0 được ánh xạ thành false.
         * 1 được ánh xạ thành true.
         */
        post.setPublished(
                resultSet.getBoolean("is_published")
        );

        post.setPublishedAt(
                getLocalDateTime(
                        resultSet,
                        "published_at"
                )
        );

        post.setCreatedAt(
                getLocalDateTime(
                        resultSet,
                        "created_at"
                )
        );

        return post;
    }

    /**
     * Chuyển DTO tạo bài viết thành model.
     *
     * coverUrl được truyền riêng vì URL chỉ có sau khi
     * service hoàn thành việc lưu bannerFile.
     */
    public static Post fromCreateDTO(
            CreatePostDTO request,
            String coverUrl
    ) {
        Objects.requireNonNull(
                request,
                "Dữ liệu tạo bài viết không được null"
        );

        Post post = new Post();

        post.setTitle(request.getTitle());
        post.setSlug(request.getSlug());
        post.setExcerpt(request.getExcerpt());
        post.setContent(request.getContent());
        post.setCategory(request.getCategory());
        post.setCoverUrl(coverUrl);
        post.setPublished(request.isPublished());
        post.setPublishedAt(request.getPublishedAt());
        post.setCreatedAt(LocalDateTime.now());

        return post;
    }

    /**
     * Cập nhật model hiện tại bằng dữ liệu từ EditPostDTO.
     *
     * Service phải quyết định coverUrl:
     * - Có ảnh mới: truyền URL ảnh mới.
     * - Không có ảnh mới: truyền URL cũ.
     */
    public static void updateFromDTO(
            Post post,
            EditPostDTO request,
            String coverUrl
    ) {
        Objects.requireNonNull(
                post,
                "Bài viết cần cập nhật không được null"
        );

        Objects.requireNonNull(
                request,
                "Dữ liệu cập nhật không được null"
        );

        post.setTitle(request.getTitle());
        post.setSlug(request.getSlug());
        post.setExcerpt(request.getExcerpt());
        post.setContent(request.getContent());
        post.setCategory(request.getCategory());
        post.setCoverUrl(coverUrl);
        post.setPublished(request.isPublished());
        post.setPublishedAt(request.getPublishedAt());
    }

    /**
     * Chuyển model Post thành DTO trả về frontend.
     */
    public static ResponsePostDTO toResponseDTO(
            Post post
    ) {
        Objects.requireNonNull(
                post,
                "Bài viết không được null"
        );

        ResponsePostDTO response =
                new ResponsePostDTO();

        response.setId(post.getId());
        response.setTitle(post.getTitle());
        response.setSlug(post.getSlug());
        response.setExcerpt(post.getExcerpt());
        response.setContent(post.getContent());
        response.setCategory(post.getCategory());
        response.setCoverUrl(post.getCoverUrl());
        response.setPublished(post.isPublished());
        response.setPublishedAt(post.getPublishedAt());
        response.setCreatedAt(post.getCreatedAt());

        return response;
    }

    /**
     * Chuyển danh sách model thành danh sách DTO.
     */
    public static List<ResponsePostDTO> toResponseDTOList(
            List<Post> posts
    ) {
        if (posts == null || posts.isEmpty()) {
            return List.of();
        }

        return posts.stream()
                .map(PostMapper::toResponseDTO)
                .toList();
    }

    /**
     * Đọc một cột DATETIME có thể null.
     */
    private static LocalDateTime getLocalDateTime(
            ResultSet resultSet,
            String columnName
    ) throws SQLException {
        Timestamp timestamp =
                resultSet.getTimestamp(columnName);

        if (timestamp == null) {
            return null;
        }

        return timestamp.toLocalDateTime();
    }
}
