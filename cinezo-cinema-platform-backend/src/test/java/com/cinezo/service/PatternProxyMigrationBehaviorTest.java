package com.cinezo.service;

import com.cinezo.service.content.MarketingService;


import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import com.cinezo.dtos.content.marketing.PostPageResponseDTO;
import com.cinezo.dtos.content.marketing.ResponsePostDTO;
import com.cinezo.service.content.exceptions.PostNotFoundException;
import com.cinezo.models.Post;
import com.cinezo.repositories.content.PostRepository;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

class PatternProxyMigrationBehaviorTest {

    @Nested
    @DisplayName("Marketing Service Behavior Tests")
    class MarketingServiceBehaviorTests {

        private PostRepository postRepository;
        private MarketingService marketingService;

        @BeforeEach
        void setUp() {
            postRepository =
                    Mockito.mock(PostRepository.class);

            marketingService =
                    new MarketingService(postRepository);
        }

        @Test
        @DisplayName(
                "getAdminPosts trả danh sách bài viết có phân trang"
        )
        void getAdminPostsReturnsPagedPosts() {
            Post post = createPost();

            when(
                    postRepository.getAll(10, 0)
            ).thenReturn(
                    List.of(post)
            );

            when(
                    postRepository.countAll()
            ).thenReturn(1L);

            PostPageResponseDTO response =
                    marketingService.getAdminPosts(
                            null,
                            1,
                            10
                    );

            assertNotNull(response);
            assertNotNull(response.getData());
            assertEquals(1, response.getData().size());
            assertEquals(1L, response.getTotalItems());
            assertEquals(1, response.getPage());
            assertEquals(10, response.getPageSize());
            assertEquals(1, response.getTotalPages());

            ResponsePostDTO responsePost =
                    response.getData().get(0);

            assertEquals(
                    post.getId(),
                    responsePost.getId()
            );

            assertEquals(
                    post.getTitle(),
                    responsePost.getTitle()
            );
        }

        @Test
        @DisplayName(
                "getAdminPosts tìm kiếm khi có keyword"
        )
        void getAdminPostsSearchesByKeyword() {
            Post post = createPost();

            when(
                    postRepository.search(
                            "khuyến mãi",
                            20,
                            0
                    )
            ).thenReturn(
                    List.of(post)
            );

            when(
                    postRepository.countSearch(
                            "khuyến mãi"
                    )
            ).thenReturn(1L);

            PostPageResponseDTO response =
                    marketingService.getAdminPosts(
                            "  khuyến mãi  ",
                            1,
                            20
                    );

            assertNotNull(response);
            assertEquals(1, response.getData().size());
            assertEquals(1L, response.getTotalItems());
        }

        @Test
        @DisplayName(
                "getAdminPostById trả về bài viết khi tồn tại"
        )
        void getAdminPostByIdReturnsPost() {
            Post post = createPost();

            when(
                    postRepository.findById(1)
            ).thenReturn(
                    Optional.of(post)
            );

            ResponsePostDTO response =
                    marketingService.getAdminPostById(1);

            assertNotNull(response);
            assertEquals(1, response.getId());
            assertEquals(
                    "Bài viết thử nghiệm",
                    response.getTitle()
            );
            assertEquals(
                    "bai-viet-thu-nghiem",
                    response.getSlug()
            );
        }

        @Test
        @DisplayName(
                "getAdminPostById ném lỗi khi không tìm thấy"
        )
        void getAdminPostByIdThrowsWhenPostNotFound() {
            when(
                    postRepository.findById(999)
            ).thenReturn(
                    Optional.empty()
            );

            assertThrows(
                    PostNotFoundException.class,
                    () -> marketingService
                            .getAdminPostById(999)
            );
        }

        @Test
        @DisplayName(
                "getAdminPostById ném lỗi khi ID không hợp lệ"
        )
        void getAdminPostByIdThrowsWhenIdIsInvalid() {
            assertThrows(
                    RuntimeException.class,
                    () -> marketingService
                            .getAdminPostById(0)
            );
        }

        @Test
        @DisplayName(
                "getPublishedPosts trả danh sách bài đã công khai"
        )
        void getPublishedPostsReturnsPublishedPosts() {
            Post post = createPost();
            post.setPublished(true);
            post.setPublishedAt(
                    LocalDateTime.now().minusMinutes(10)
            );

            when(
                    postRepository.findAllPublished(
                            10,
                            0
                    )
            ).thenReturn(
                    List.of(post)
            );

            when(
                    postRepository.countAllPublished()
            ).thenReturn(1L);

            PostPageResponseDTO response =
                    marketingService.getPublishedPosts(
                            null,
                            1,
                            10
                    );

            assertNotNull(response);
            assertEquals(1, response.getData().size());
            assertTrue(
                    response.getData()
                            .get(0)
                            .isPublished()
            );
        }

        @Test
        @DisplayName(
                "getPublishedPostBySlug trả bài viết khi slug tồn tại"
        )
        void getPublishedPostBySlugReturnsPost() {
            Post post = createPost();
            post.setPublished(true);

            when(
                    postRepository.findPublishedBySlug(
                            "bai-viet-thu-nghiem"
                    )
            ).thenReturn(
                    Optional.of(post)
            );

            ResponsePostDTO response =
                    marketingService
                            .getPublishedPostBySlug(
                                    "Bai-Viet-Thu-Nghiem"
                            );

            assertNotNull(response);
            assertEquals(
                    "bai-viet-thu-nghiem",
                    response.getSlug()
            );
        }

        @Test
        @DisplayName(
                "getPublishedPostBySlug ném lỗi khi không tìm thấy"
        )
        void getPublishedPostBySlugThrowsWhenNotFound() {
            when(
                    postRepository.findPublishedBySlug(
                            "khong-ton-tai"
                    )
            ).thenReturn(
                    Optional.empty()
            );

            assertThrows(
                    PostNotFoundException.class,
                    () -> marketingService
                            .getPublishedPostBySlug(
                                    "khong-ton-tai"
                            )
            );
        }

        private Post createPost() {
            Post post = new Post();

            post.setId(1);
            post.setTitle("Bài viết thử nghiệm");
            post.setSlug("bai-viet-thu-nghiem");
            post.setExcerpt("Mô tả ngắn");
            post.setContent("# Nội dung thử nghiệm");
            post.setCategory("PROMOTION");
            post.setCoverUrl(
                    "/uploads/posts/test.webp"
            );
            post.setPublished(false);
            post.setPublishedAt(null);
            post.setCreatedAt(
                    LocalDateTime.now()
            );

            return post;
        }
    }
}
