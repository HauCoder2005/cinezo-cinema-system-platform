package CinemaBooking.Group2.dtos.marketing;

public class StatusPostDTO {

    private boolean success;
    private String message;
    private Integer postId;
    private boolean published;

    public StatusPostDTO() {
    }

    public StatusPostDTO(
            boolean success,
            String message,
            Integer postId,
            boolean published
    ) {
        this.success = success;
        this.message = message;
        this.postId = postId;
        this.published = published;
    }

    public boolean isSuccess() {
        return success;
    }

    public void setSuccess(boolean success) {
        this.success = success;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public Integer getPostId() {
        return postId;
    }

    public void setPostId(Integer postId) {
        this.postId = postId;
    }

    public boolean isPublished() {
        return published;
    }

    public void setPublished(boolean published) {
        this.published = published;
    }
}
