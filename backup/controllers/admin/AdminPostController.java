package CinemaBooking.Group2.controllers.admin;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import CinemaBooking.Group2.dtos.marketing.CreatePostDTO;
import CinemaBooking.Group2.dtos.marketing.DeletePostDTO;
import CinemaBooking.Group2.dtos.marketing.EditPostDTO;
import CinemaBooking.Group2.dtos.marketing.PostPageResponseDTO;
import CinemaBooking.Group2.dtos.marketing.ResponsePostDTO;
import CinemaBooking.Group2.dtos.marketing.StatusPostDTO;
import CinemaBooking.Group2.dtos.marketing.UpdatePostStatusDTO;
import CinemaBooking.Group2.service.MarketingService;

@RestController
@RequestMapping("/api/admin/posts")
public class AdminPostController {

    private final MarketingService marketingService;

    public AdminPostController(
            MarketingService marketingService
    ) {
        this.marketingService = marketingService;
    }

    /**
     * Lấy danh sách bài viết cho trang quản trị.
     *
     * Danh sách bao gồm cả bài nháp và bài đã xuất bản.
     */
    @GetMapping
    public ResponseEntity<PostPageResponseDTO> getAdminPosts(
            @RequestParam(
                    required = false,
                    defaultValue = ""
            )
            String keyword,

            @RequestParam(
                    defaultValue = "1"
            )
            int page,

            @RequestParam(
                    defaultValue = "20"
            )
            int pageSize
    ) {
        return ResponseEntity.ok(
                marketingService.getAdminPosts(
                        keyword,
                        page,
                        pageSize
                )
        );
    }

    /**
     * Lấy chi tiết bài viết theo ID.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ResponsePostDTO> getPostById(
            @PathVariable int id
    ) {
        return ResponseEntity.ok(
                marketingService.getAdminPostById(id)
        );
    }

    /**
     * Tạo bài viết mới.
     *
     * Request sử dụng multipart/form-data vì có thể gửi ảnh cover.
     */
    @PostMapping(
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<StatusPostDTO> createPost(
            @ModelAttribute CreatePostDTO request
    ) {
        StatusPostDTO response =
                marketingService.createPost(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    /**
     * Cập nhật toàn bộ thông tin bài viết.
     *
     * Request sử dụng multipart/form-data để hỗ trợ thay ảnh cover.
     */
    @PutMapping(
            value = "/{id}",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public ResponseEntity<StatusPostDTO> updatePost(
            @PathVariable int id,
            @ModelAttribute EditPostDTO request
    ) {
        return ResponseEntity.ok(
                marketingService.updatePost(
                        id,
                        request
                )
        );
    }

    /**
     * Cập nhật riêng trạng thái xuất bản.
     */
    @PatchMapping("/{id}/status")
    public ResponseEntity<StatusPostDTO> updatePostStatus(
            @PathVariable int id,
            @RequestBody UpdatePostStatusDTO request
    ) {
        return ResponseEntity.ok(
                marketingService.updatePostStatus(
                        id,
                        request
                )
        );
    }

    /**
     * Xóa bài viết theo ID.
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<DeletePostDTO> deletePost(
            @PathVariable int id
    ) {
        return ResponseEntity.ok(
                marketingService.deletePost(id)
        );
    }
}
