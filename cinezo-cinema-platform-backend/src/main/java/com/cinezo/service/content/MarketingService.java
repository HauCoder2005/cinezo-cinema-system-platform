package com.cinezo.service.content;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import com.cinezo.dtos.content.marketing.CreatePostDTO;
import com.cinezo.dtos.content.marketing.DeletePostDTO;
import com.cinezo.dtos.content.marketing.EditPostDTO;
import com.cinezo.dtos.content.marketing.PostPageResponseDTO;
import com.cinezo.dtos.content.marketing.ResponsePostDTO;
import com.cinezo.dtos.content.marketing.StatusPostDTO;
import com.cinezo.dtos.content.marketing.UpdatePostStatusDTO;
import com.cinezo.service.content.exceptions.DuplicatePostSlugException;
import com.cinezo.service.content.exceptions.PostNotFoundException;
import com.cinezo.service.content.exceptions.PostValidationException;
import com.cinezo.mappers.PostMapper;
import com.cinezo.models.Post;
import com.cinezo.repositories.content.PostRepository;
import com.cinezo.ultis.FileUltility;

/**
 * Service xử lý toàn bộ nghiệp vụ bài viết marketing:
 * xem danh sách, xem chi tiết, tạo, sửa, đổi trạng thái, xóa.
 *
 * Các thư viện / thành phần được dùng trong class này:
 *
 * - {@link Service}
 *   Annotation của Spring Framework. Đánh dấu class thuộc tầng Service (business logic).
 *   Spring sẽ tự tạo bean và quản lý vòng đời của class này.
 *
 * - {@link Transactional}
 *   Annotation quản lý transaction database của Spring.
 *   - Đặt ở class với readOnly = true: mọi method mặc định chỉ đọc, tối ưu kết nối DB.
 *   - Các method ghi (create/update/delete) ghi đè @Transactional để mở transaction ghi,
 *     tự commit khi thành công và rollback khi có exception.
 *
 * - {@link MultipartFile}
 *   Interface của Spring Web. Đại diện cho file được client gửi lên qua HTTP multipart/form-data
 *   (ví dụ ảnh banner/cover). Cho phép đọc tên file, kích thước, nội dung stream.
 *
 * - {@link LocalDateTime}
 *   Class thời gian của Java (java.time). Dùng để lưu createdAt và publishedAt,
 *   không phụ thuộc timezone phức tạp như Date cũ.
 *
 * - {@link Locale}
 *   Dùng Locale.ROOT khi chuyển slug về chữ thường để kết quả luôn nhất quán,
 *   không bị ảnh hưởng bởi ngôn ngữ/hệ điều hành máy chủ.
 *
 * - {@link List}
 *   Cấu trúc danh sách Java. Chứa nhiều đối tượng Post trả về từ repository.
 *
 * - {@link PostRepository}
 *   Tầng truy cập dữ liệu (DAO). Chịu trách nhiệm gọi SQL qua JdbcTemplate.
 *
 * - {@link PostMapper}
 *   Chuyển đổi qua lại giữa Entity (Post) và DTO (Create/Edit/Response).
 *
 * - {@link FileUltility}
 *   Tiện ích tự viết: upload ảnh lên thư mục server và xóa file khi cần.
 *
 * - Các Exception (PostNotFoundException, PostValidationException, DuplicatePostSlugException)
 *   Exception nghiệp vụ tùy chỉnh, dùng để báo lỗi rõ ràng lên tầng Controller/API.
 */
@Service
@Transactional(readOnly = true)
public class MarketingService {

    /** Số trang mặc định khi client không gửi hoặc gửi sai. */
    private static final int DEFAULT_PAGE = 1;

    /** Số bản ghi mỗi trang mặc định. */
    private static final int DEFAULT_PAGE_SIZE = 20;

    /** Giới hạn tối đa số bản ghi mỗi trang để tránh query quá nặng. */
    private static final int MAX_PAGE_SIZE = 100;

    private static final int MAX_TITLE_LENGTH = 255;
    private static final int MAX_SLUG_LENGTH = 255;
    private static final int MAX_EXCERPT_LENGTH = 500;
    private static final int MAX_CATEGORY_LENGTH = 100;

    /**
     * Regex kiểm tra định dạng slug hợp lệ:
     * chỉ gồm chữ thường, số, và dấu gạch ngang giữa các phần
     * (ví dụ: huong-dan-dat-ve).
     */
    private static final String SLUG_PATTERN =
            "^[a-z0-9]+(?:-[a-z0-9]+)*$";

    /**
     * Thư mục vật lý trên server dùng để lưu ảnh bài viết.
     * Được truyền vào FileUltility khi upload/xóa file.
     */
    private static final String POST_UPLOAD_FOLDER =
            "uploads/posts";

    /**
     * Tiền tố URL public của ảnh bài viết.
     * Dùng để nhận biết ảnh nội bộ hệ thống trước khi xóa file.
     */
    private static final String POST_UPLOAD_PREFIX =
            "/uploads/posts";

    /**
     * Repository thao tác bảng post.
     * Spring inject qua constructor (Constructor Injection) — cách khuyến nghị,
     * giúp class bất biến hơn và dễ test.
     */
    private final PostRepository postRepository;

    /**
     * Khởi tạo MarketingService.
     * Spring tự truyền PostRepository vào nhờ cơ chế Dependency Injection.
     *
     * @param postRepository repository thao tác dữ liệu bài viết
     */
    public MarketingService(PostRepository postRepository) {
        this.postRepository = postRepository;
    }

    /**
     * Lấy danh sách bài viết cho trang quản trị (có phân trang và tìm kiếm).
     *
     * Luồng xử lý:
     * 1. Chuẩn hóa page / pageSize an toàn.
     * 2. Chuẩn hóa keyword (null/blank → null).
     * 3. Không có keyword → lấy danh sách theo trang.
     * 4. Có keyword → tìm kiếm title/excerpt/category theo trang.
     * 5. Đếm tổng bản ghi để tính tổng số trang.
     * 6. Map Entity → DTO và đóng gói PostPageResponseDTO.
     *
     * @param keyword  từ khóa tìm kiếm, có thể null hoặc rỗng
     * @param page     số trang (bắt đầu từ 1)
     * @param pageSize số bản ghi trên mỗi trang
     * @return đối tượng phân trang chứa list bài viết + metadata
     */
    public PostPageResponseDTO getAdminPosts(
            String keyword,
            int page,
            int pageSize
    ) {
        PageRequest pageRequest =
                normalizePageRequest(page, pageSize);

        String searchKeyword =
                normalizeOptionalText(keyword);

        List<Post> posts;
        long totalItems;

        if (searchKeyword == null) {
            posts = postRepository.getAll(
                    pageRequest.limit(),
                    pageRequest.offset()
            );
            totalItems =
                    postRepository.countAll();
        } else {
            posts = postRepository.search(
                    searchKeyword,
                    pageRequest.limit(),
                    pageRequest.offset()
            );
            totalItems =
                    postRepository.countSearch(
                            searchKeyword
                    );
        }

        return createPageResponse(
                posts,
                totalItems,
                pageRequest
        );
    }

    /**
     * Lấy danh sách bài viết công khai (đã published và đến hạn hiển thị).
     *
     * Khác getAdminPosts ở chỗ chỉ lấy bài thỏa điều kiện:
     * is_published = true và published_at không nằm trong tương lai.
     *
     * @param keyword  từ khóa tìm kiếm, có thể null hoặc rỗng
     * @param page     số trang (bắt đầu từ 1)
     * @param pageSize số bản ghi trên mỗi trang
     * @return đối tượng phân trang dành cho phía người dùng
     */
    public PostPageResponseDTO getPublishedPosts(
            String keyword,
            int page,
            int pageSize
    ) {
        PageRequest pageRequest =
                normalizePageRequest(page, pageSize);

        String searchKeyword =
                normalizeOptionalText(keyword);

        List<Post> posts;
        long totalItems;

        if (searchKeyword == null) {
            posts =
                    postRepository.findAllPublished(
                            pageRequest.limit(),
                            pageRequest.offset()
                    );
            totalItems =
                    postRepository.countAllPublished();
        } else {
            posts =
                    postRepository.searchPublished(
                            searchKeyword,
                            pageRequest.limit(),
                            pageRequest.offset()
                    );
            totalItems =
                    postRepository.countSearchPublished(
                            searchKeyword
                    );
        }

        return createPageResponse(
                posts,
                totalItems,
                pageRequest
        );
    }

    /**
     * Lấy chi tiết một bài viết theo ID cho quản trị viên.
     *
     * Dùng PostMapper.toResponseDTO để chuyển Entity Post
     * sang ResponsePostDTO (chỉ chứa dữ liệu cần trả về API).
     *
     * @param id ID bài viết
     * @return DTO chi tiết bài viết
     * @throws PostNotFoundException nếu không tìm thấy bài viết
     */
    public ResponsePostDTO getAdminPostById(int id) {
        return PostMapper.toResponseDTO(
                findPostById(id)
        );
    }

    /**
     * Lấy chi tiết bài viết công khai theo ID.
     *
     * Chỉ trả về bài đã published và đến hạn hiển thị.
     * Dùng Optional.orElseThrow của Java để ném exception
     * khi không có dữ liệu, tránh NullPointerException.
     *
     * @param id ID bài viết
     * @return DTO chi tiết bài viết public
     * @throws PostNotFoundException nếu bài không tồn tại hoặc chưa public
     */
    public ResponsePostDTO getPublishedPostById(int id) {
        validateId(id);

        Post post =
                postRepository.findPublishedById(id)
                        .orElseThrow(
                                () -> new PostNotFoundException(id)
                        );

        return PostMapper.toResponseDTO(post);
    }

    /**
     * Lấy chi tiết bài viết công khai theo slug.
     *
     * Dùng cho URL thân thiện SEO, ví dụ: /posts/huong-dan-dat-ve.
     * Slug được chuẩn hóa và kiểm tra định dạng trước khi truy vấn.
     *
     * @param slug đường dẫn thân thiện của bài viết
     * @return DTO chi tiết bài viết public
     * @throws PostNotFoundException nếu không tìm thấy
     */
    public ResponsePostDTO getPublishedPostBySlug(String slug) {
        String normalizedSlug =
                validateAndNormalizeSlug(slug);

        Post post =
                postRepository
                        .findPublishedBySlug(normalizedSlug)
                        .orElseThrow(
                                () -> new PostNotFoundException(
                                        normalizedSlug
                                )
                        );

        return PostMapper.toResponseDTO(post);
    }

    /**
     * Tạo bài viết mới.
     *
     * Quy trình chi tiết:
     * 1. Validate toàn bộ field bắt buộc và độ dài.
     * 2. Chuẩn hóa slug + kiểm tra trùng.
     * 3. Upload ảnh cover nếu client gửi MultipartFile.
     * 4. Map CreatePostDTO → Entity Post bằng PostMapper.
     * 5. Gán slug, publishedAt, createdAt rồi lưu DB.
     * 6. Nếu lỗi sau khi đã upload ảnh: xóa ảnh để tránh file rác.
     *
     * @Transactional (ghi): mở transaction ghi; rollback tự động khi exception.
     *
     * @param request dữ liệu tạo bài viết từ client
     * @return StatusPostDTO mô tả kết quả tạo bài
     */
    @Transactional
    public StatusPostDTO createPost(CreatePostDTO request) {
        validateCreateRequest(request);

        String normalizedSlug =
                validateAndNormalizeSlug(
                        request.getSlug()
                );
        validateUniqueSlug(normalizedSlug);

        String uploadedCoverUrl = null;

        try {
            uploadedCoverUrl =
                    resolveCreateCoverUrl(request);
            deleteOnRollback(uploadedCoverUrl);

            Post post =
                    PostMapper.fromCreateDTO(
                            request,
                            uploadedCoverUrl
                    );

            post.setSlug(normalizedSlug);
            post.setPublishedAt(
                    resolvePublishedAt(
                            request.isPublished(),
                            request.getPublishedAt()
                    )
            );
            post.setCreatedAt(
                    LocalDateTime.now()
            );

            int createdId =
                    postRepository.create(post);

            if (createdId <= 0) {
                throw new IllegalStateException(
                        "Không thể tạo bài viết"
                );
            }

            return new StatusPostDTO(
                    true,
                    "Thêm bài viết thành công",
                    createdId,
                    post.isPublished()
            );
        } catch (RuntimeException exception) {
            deleteImageSafely(uploadedCoverUrl);
            throw exception;
        }
    }

    /**
     * Cập nhật toàn bộ thông tin bài viết.
     *
     * Quy trình chi tiết:
     * 1. Validate request và lấy bài viết hiện có.
     * 2. Kiểm tra slug không trùng với bài khác.
     * 3. Upload ảnh mới nếu có file.
     * 4. Quyết định coverUrl cuối cùng (file mới / url request / url cũ).
     * 5. Cập nhật entity qua PostMapper rồi lưu DB.
     * 6. Nếu đã upload ảnh mới thành công: xóa ảnh cũ (nếu khác nhau).
     * 7. Nếu lỗi: xóa ảnh mới vừa upload (rollback file).
     *
     * @param id      ID bài viết cần cập nhật
     * @param request dữ liệu chỉnh sửa từ client
     * @return StatusPostDTO mô tả kết quả cập nhật
     */
    @Transactional
    public StatusPostDTO updatePost(
            int id,
            EditPostDTO request
    ) {
        validateUpdateRequest(request);

        Post existingPost =
                findPostById(id);

        String normalizedSlug =
                validateAndNormalizeSlug(
                        request.getSlug()
                );
        validateUniqueSlugForUpdate(
                normalizedSlug,
                id
        );

        String oldCoverUrl =
                existingPost.getCoverUrl();
        String uploadedCoverUrl = null;

        try {
            uploadedCoverUrl =
                    uploadImageIfPresent(
                            request.getBannerFile()
                    );
            deleteOnRollback(uploadedCoverUrl);

            String resolvedCoverUrl =
                    resolveUpdateCoverUrl(
                            request.getCoverUrl(),
                            oldCoverUrl,
                            uploadedCoverUrl
                    );

            PostMapper.updateFromDTO(
                    existingPost,
                    request,
                    resolvedCoverUrl
            );

            existingPost.setSlug(
                    normalizedSlug
            );
            existingPost.setPublishedAt(
                    resolvePublishedAt(
                            request.isPublished(),
                            request.getPublishedAt()
                    )
            );

            int affectedRows =
                    postRepository.update(
                            existingPost
                    );

            if (affectedRows != 1) {
                throw new IllegalStateException(
                        "Không thể cập nhật bài viết"
                );
            }

            if (oldCoverUrl != null && !oldCoverUrl.equals(resolvedCoverUrl)) {
                deleteAfterCommit(oldCoverUrl);
            }

            return new StatusPostDTO(
                    true,
                    "Cập nhật bài viết thành công",
                    id,
                    existingPost.isPublished()
            );
        } catch (RuntimeException exception) {
            deleteImageSafely(uploadedCoverUrl);
            throw exception;
        }
    }

    /**
     * Cập nhật riêng trạng thái xuất bản của bài viết.
     *
     * - published = true:
     *   giữ publishedAt cũ nếu đã có, ngược lại lấy LocalDateTime.now().
     * - published = false:
     *   đặt publishedAt = null (chuyển về bản nháp).
     *
     * @param id      ID bài viết
     * @param request DTO chứa trạng thái published mới
     * @return StatusPostDTO mô tả kết quả đổi trạng thái
     */
    @Transactional
    public StatusPostDTO updatePostStatus(
            int id,
            UpdatePostStatusDTO request
    ) {
        if (request == null) {
            throw new PostValidationException(
                    "Dữ liệu trạng thái không được để trống"
            );
        }

        Post existingPost =
                findPostById(id);

        boolean published =
                request.isPublished();

        LocalDateTime publishedAt =
                published
                        ? resolveStatusPublishedAt(
                        existingPost
                )
                        : null;

        int affectedRows =
                postRepository.updateStatus(
                        id,
                        published,
                        publishedAt
                );

        if (affectedRows != 1) {
            throw new IllegalStateException(
                    "Không thể cập nhật trạng thái bài viết"
            );
        }

        String message =
                published
                        ? "Xuất bản bài viết thành công"
                        : "Chuyển bài viết về bản nháp thành công";

        return new StatusPostDTO(
                true,
                message,
                id,
                published
        );
    }

    /**
     * Xóa bài viết theo ID và xóa ảnh cover nội bộ (nếu có).
     *
     * Thứ tự an toàn:
     * 1. Tìm bài viết (đảm bảo tồn tại).
     * 2. Xóa bản ghi trong database.
     * 3. Xóa file ảnh trên server nếu URL thuộc thư mục upload nội bộ.
     *
     * @param id ID bài viết cần xóa
     * @return DeletePostDTO mô tả kết quả xóa
     */
    @Transactional
    public DeletePostDTO deletePost(int id) {
        Post existingPost =
                findPostById(id);

        int affectedRows =
                postRepository.delete(id);

        if (affectedRows != 1) {
            throw new IllegalStateException(
                    "Không thể xóa bài viết"
            );
        }

        deleteAfterCommit(existingPost.getCoverUrl());

        return new DeletePostDTO(
                true,
                "Xóa bài viết thành công",
                id
        );
    }

    /**
     * Tìm bài viết theo ID, bắt buộc phải tồn tại.
     *
     * Dùng Optional từ repository:
     * - Có dữ liệu → trả về Post.
     * - Không có → ném PostNotFoundException.
     * Cách này ép tầng service xử lý rõ trường hợp "không tìm thấy",
     * tránh trả null gây NullPointerException ở tầng trên.
     *
     * @param id ID bài viết
     * @return entity Post
     */
    private Post findPostById(int id) {
        validateId(id);
        return postRepository.findById(id)
                .orElseThrow(
                        () -> new PostNotFoundException(id)
                );
    }

    /**
     * Kiểm tra CreatePostDTO không null và các field hợp lệ.
     */
    private void validateCreateRequest(CreatePostDTO request) {
        if (request == null) {
            throw new PostValidationException(
                    "Dữ liệu bài viết không được để trống"
            );
        }
        validatePostFields(
                request.getTitle(),
                request.getSlug(),
                request.getExcerpt(),
                request.getContent(),
                request.getCategory()
        );
    }

    /**
     * Kiểm tra EditPostDTO không null và các field hợp lệ.
     */
    private void validateUpdateRequest(EditPostDTO request) {
        if (request == null) {
            throw new PostValidationException(
                    "Dữ liệu cập nhật không được để trống"
            );
        }
        validatePostFields(
                request.getTitle(),
                request.getSlug(),
                request.getExcerpt(),
                request.getContent(),
                request.getCategory()
        );
    }

    /**
     * Kiểm tra các trường dùng chung khi tạo / cập nhật:
     * - Bắt buộc: title, slug, content, category
     * - Độ dài tối đa theo hằng số
     * - Định dạng slug hợp lệ
     */
    private void validatePostFields(
            String title,
            String slug,
            String excerpt,
            String content,
            String category
    ) {
        validateRequired(
                title,
                "Tiêu đề không được để trống"
        );
        validateRequired(
                slug,
                "Slug không được để trống"
        );
        validateRequired(
                content,
                "Nội dung không được để trống"
        );
        validateRequired(
                category,
                "Danh mục không được để trống"
        );

        validateLength(
                title,
                MAX_TITLE_LENGTH,
                "Tiêu đề không được vượt quá 255 ký tự"
        );
        validateLength(
                slug,
                MAX_SLUG_LENGTH,
                "Slug không được vượt quá 255 ký tự"
        );
        validateLength(
                excerpt,
                MAX_EXCERPT_LENGTH,
                "Mô tả ngắn không được vượt quá 500 ký tự"
        );
        validateLength(
                category,
                MAX_CATEGORY_LENGTH,
                "Danh mục không được vượt quá 100 ký tự"
        );

        validateAndNormalizeSlug(slug);
    }

    /**
     * Kiểm tra chuỗi bắt buộc: không được null và không được chỉ chứa khoảng trắng.
     * Dùng String.isBlank() của Java 11+.
     */
    private void validateRequired(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new PostValidationException(
                    message
            );
        }
    }

    /**
     * Kiểm tra độ dài chuỗi sau khi trim không vượt quá giới hạn.
     */
    private void validateLength(
            String value,
            int maximumLength,
            String message
    ) {
        if (
                value != null
                        && value.trim().length()
                        > maximumLength
        ) {
            throw new PostValidationException(
                    message
            );
        }
    }

    /**
     * Kiểm tra ID hợp lệ. ID phải là số nguyên dương.
     */
    private void validateId(int id) {
        if (id <= 0) {
            throw new PostValidationException(
                    "ID bài viết không hợp lệ"
            );
        }
    }

    /**
     * Kiểm tra slug chưa tồn tại khi tạo bài mới.
     * Nếu đã tồn tại → ném DuplicatePostSlugException.
     */
    private void validateUniqueSlug(String slug) {
        if (postRepository.existsBySlug(slug)) {
            throw new DuplicatePostSlugException(
                    slug
            );
        }
    }

    /**
     * Kiểm tra slug không trùng với bài viết khác khi cập nhật.
     * Bài đang sửa (postId) được loại khỏi phép so sánh.
     */
    private void validateUniqueSlugForUpdate(
            String slug,
            int postId
    ) {
        if (
                postRepository.existsBySlugExcludingId(
                        slug,
                        postId
                )
        ) {
            throw new DuplicatePostSlugException(
                    slug
            );
        }
    }

    /**
     * Chuẩn hóa slug (trim + lower-case) rồi kiểm tra khớp regex SLUG_PATTERN.
     *
     * @return slug đã chuẩn hóa
     * @throws PostValidationException nếu slug rỗng hoặc sai định dạng
     */
    private String validateAndNormalizeSlug(String slug) {
        String normalizedSlug =
                normalizeSlug(slug);

        if (
                normalizedSlug == null
                        || !normalizedSlug.matches(
                        SLUG_PATTERN
                )
        ) {
            throw new PostValidationException(
                    "Slug chỉ được chứa chữ thường, số và dấu gạch ngang"
            );
        }

        return normalizedSlug;
    }

    /**
     * Xác định URL ảnh cover khi tạo bài viết.
     * Ưu tiên file upload; nếu không có file thì lấy coverUrl từ request.
     */
    private String resolveCreateCoverUrl(CreatePostDTO request) {
        String uploadedCoverUrl =
                uploadImageIfPresent(
                        request.getBannerFile()
                );

        if (uploadedCoverUrl != null) {
            return uploadedCoverUrl;
        }

        return normalizeOptionalText(
                request.getCoverUrl()
        );
    }

    /**
     * Xác định URL ảnh cover khi cập nhật bài viết.
     *
     * Thứ tự ưu tiên:
     * 1. Có file upload mới → dùng URL mới.
     * 2. Có coverUrl trong request → dùng URL đó.
     * 3. Không có cả hai → giữ URL cũ của bài viết.
     */
    private String resolveUpdateCoverUrl(
            String requestedCoverUrl,
            String oldCoverUrl,
            String uploadedCoverUrl
    ) {
        if (uploadedCoverUrl != null) {
            return uploadedCoverUrl;
        }

        String normalizedCoverUrl =
                normalizeOptionalText(
                        requestedCoverUrl
                );

        return normalizedCoverUrl != null
                ? normalizedCoverUrl
                : oldCoverUrl;
    }

    /**
     * Upload ảnh nếu client gửi MultipartFile hợp lệ.
     *
     * MultipartFile: abstraction của Spring cho file trong HTTP request.
     * FileUltility.uploadFileImage: lưu file vào thư mục server
     * và trả về URL public để lưu vào database.
     *
     * @param file file ảnh từ request, có thể null
     * @return URL ảnh đã upload, hoặc null nếu không có file
     * @throws IllegalStateException nếu upload thất bại
     */
    private String uploadImageIfPresent(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return null;
        }

        String imageUrl =
                FileUltility.uploadFileImage(
                        file,
                        POST_UPLOAD_FOLDER,
                        POST_UPLOAD_PREFIX
                );

        if (imageUrl == null || imageUrl.isBlank()) {
            throw new IllegalStateException(
                    "Không thể tải ảnh bài viết"
            );
        }

        return imageUrl;
    }

    /**
     * Xóa ảnh nội bộ một cách an toàn.
     *
     * Tiện ích kiểm tra tiền tố URL và tên file trước khi xóa ảnh nội bộ.
     * - Phần tên file không chứa path traversal (/, \)
     *
     * FileUltility.deleteFile kiểm tra prefix và tên file trước khi xóa.
     */
    private void deleteImageSafely(String imageUrl) {
        FileUltility.deleteFile(
                POST_UPLOAD_FOLDER,
                POST_UPLOAD_PREFIX,
                imageUrl
        );
    }

    private void deleteAfterCommit(String imageUrl) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    deleteImageSafely(imageUrl);
                }
            });
        } else {
            deleteImageSafely(imageUrl);
        }
    }

    private void deleteOnRollback(String imageUrl) {
        if (imageUrl != null && TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status != STATUS_COMMITTED) {
                        deleteImageSafely(imageUrl);
                    }
                }
            });
        }
    }

    /**
     * Xác định publishedAt khi tạo hoặc cập nhật toàn bộ bài viết.
     *
     * - Không xuất bản → null
     * - Xuất bản + client gửi thời gian → dùng thời gian đó
     * - Xuất bản + không gửi thời gian → LocalDateTime.now()
     */
    private LocalDateTime resolvePublishedAt(
            boolean published,
            LocalDateTime requestedTime
    ) {
        if (!published) {
            return null;
        }

        return requestedTime != null
                ? requestedTime
                : LocalDateTime.now();
    }

    /**
     * Xác định publishedAt khi chỉ đổi trạng thái sang published.
     * Giữ thời gian cũ nếu đã có; nếu chưa có thì lấy thời điểm hiện tại.
     */
    private LocalDateTime resolveStatusPublishedAt(Post post) {
        return post.getPublishedAt() != null
                ? post.getPublishedAt()
                : LocalDateTime.now();
    }

    /**
     * Tạo đối tượng phản hồi phân trang.
     *
     * PostMapper.toResponseDTOList: chuyển List&lt;Post&gt; sang List&lt;ResponsePostDTO&gt;.
     * calculateTotalPages: tính tổng số trang từ totalItems và page size.
     */
    private PostPageResponseDTO createPageResponse(
            List<Post> posts,
            long totalItems,
            PageRequest pageRequest
    ) {
        List<ResponsePostDTO> data =
                PostMapper.toResponseDTOList(
                        posts
                );

        int totalPages =
                calculateTotalPages(
                        totalItems,
                        pageRequest.limit()
                );

        return new PostPageResponseDTO(
                data,
                totalItems,
                pageRequest.page(),
                pageRequest.limit(),
                totalPages
        );
    }

    /**
     * Chuẩn hóa tham số phân trang nhận từ controller.
     *
     * - page &lt; 1 → DEFAULT_PAGE
     * - pageSize &lt;= 0 → DEFAULT_PAGE_SIZE
     * - pageSize quá lớn → MAX_PAGE_SIZE
     * - offset = (page - 1) * pageSize, dùng long trung gian để tránh tràn int
     *
     * @return PageRequest bất biến chứa page, limit, offset đã an toàn
     */
    private PageRequest normalizePageRequest(
            int page,
            int pageSize
    ) {
        int safePage =
                Math.max(
                        page,
                        DEFAULT_PAGE
                );

        int safePageSize =
                pageSize <= 0
                        ? DEFAULT_PAGE_SIZE
                        : Math.min(
                        pageSize,
                        MAX_PAGE_SIZE
                );

        long calculatedOffset =
                (long) (safePage - 1)
                        * safePageSize;

        int safeOffset =
                calculatedOffset > Integer.MAX_VALUE
                        ? Integer.MAX_VALUE
                        : (int) calculatedOffset;

        return new PageRequest(
                safePage,
                safePageSize,
                safeOffset
        );
    }

    /**
     * Tính tổng số trang theo công thức làm tròn lên:
     * totalPages = ceil(totalItems / pageSize)
     * = (totalItems + pageSize - 1) / pageSize
     */
    private int calculateTotalPages(
            long totalItems,
            int pageSize
    ) {
        if (totalItems <= 0) {
            return 0;
        }

        long totalPages =
                (totalItems + pageSize - 1)
                        / pageSize;

        return totalPages > Integer.MAX_VALUE
                ? Integer.MAX_VALUE
                : (int) totalPages;
    }

    /**
     * Chuẩn hóa slug: loại khoảng trắng hai đầu và chuyển về chữ thường.
     * Dùng Locale.ROOT để kết quả không phụ thuộc locale máy chủ.
     *
     * @return slug đã chuẩn hóa, hoặc null nếu đầu vào rỗng
     */
    private String normalizeSlug(String slug) {
        if (slug == null || slug.isBlank()) {
            return null;
        }
        return slug
                .trim()
                .toLowerCase(Locale.ROOT);
    }

    /**
     * Chuẩn hóa text không bắt buộc.
     * null hoặc blank → null; ngược lại → trim().
     */
    private String normalizeOptionalText(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    /**
     * Record Java 16+: kiểu dữ liệu bất biến (immutable) chứa thông tin phân trang.
     *
     * - page: số trang hiện tại (1-based), dùng trả về client
     * - limit: số bản ghi mỗi trang, dùng trong LIMIT của SQL
     * - offset: vị trí bắt đầu (0-based), dùng trong OFFSET của SQL
     *
     * Record tự sinh constructor, getter (page()/limit()/offset()),
     * equals, hashCode, toString — không cần viết thêm boilerplate.
     */
    private record PageRequest(
            int page,
            int limit,
            int offset
    ) {
    }
}
