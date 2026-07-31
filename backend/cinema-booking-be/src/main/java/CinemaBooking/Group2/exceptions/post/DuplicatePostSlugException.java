package CinemaBooking.Group2.exceptions.post;

public class DuplicatePostSlugException extends RuntimeException {

    public DuplicatePostSlugException(String slug) {
        super("Slug bài viết đã tồn tại: " + slug);
    }
}
