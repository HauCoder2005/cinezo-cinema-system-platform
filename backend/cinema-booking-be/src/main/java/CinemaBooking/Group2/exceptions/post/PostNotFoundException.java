package CinemaBooking.Group2.exceptions.post;

public class PostNotFoundException extends RuntimeException {

    public PostNotFoundException(int id) {
        super("Không tìm thấy bài viết có ID: " + id);
    }

    public PostNotFoundException(String slug) {
        super("Không tìm thấy bài viết có slug: " + slug);
    }
}
