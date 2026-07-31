package CinemaBooking.Group2.controllers.client;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import CinemaBooking.Group2.dtos.marketing.PostPageResponseDTO;
import CinemaBooking.Group2.dtos.marketing.ResponsePostDTO;
import CinemaBooking.Group2.service.MarketingService;

@RestController
@RequestMapping("/api/public/posts")
public class ClientPostController {

    private static final int DEFAULT_PAGE = 1;
    private static final int DEFAULT_PAGE_SIZE = 10;

    private final MarketingService marketingService;

    public ClientPostController(
            MarketingService marketingService
    ) {
        this.marketingService = marketingService;
    }

    /**
     * Lấy danh sách bài viết đã xuất bản.
     *
     * Có thể truyền keyword để tìm theo tiêu đề,
     * mô tả ngắn hoặc danh mục.
     */
    @GetMapping
    public ResponseEntity<PostPageResponseDTO> getPublishedPosts(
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
                    defaultValue = "10"
            )
            int pageSize
    ) {
        PostPageResponseDTO response =
                marketingService.getPublishedPosts(
                        keyword,
                        page,
                        pageSize
                );

        return ResponseEntity.ok(response);
    }

    /**
     * Lấy chi tiết bài viết công khai theo ID.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ResponsePostDTO> getPublishedPostById(
            @PathVariable int id
    ) {
        ResponsePostDTO response =
                marketingService.getPublishedPostById(id);

        return ResponseEntity.ok(response);
    }

    /**
     * Lấy chi tiết bài viết công khai theo slug.
     *
     * Route theo slug được ưu tiên dùng cho trang chi tiết
     * vì thân thiện hơn với SEO.
     */
    @GetMapping("/slug/{slug}")
    public ResponseEntity<ResponsePostDTO> getPublishedPostBySlug(
            @PathVariable String slug
    ) {
        ResponsePostDTO response =
                marketingService.getPublishedPostBySlug(slug);

        return ResponseEntity.ok(response);
    }
}
