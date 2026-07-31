package CinemaBooking.Group2.dtos.marketing;

public class DeletePostDTO {
    private boolean success;
    private String message;
    private Integer postId;

    public DeletePostDTO() {
    }

    public DeletePostDTO(
            boolean success,
            String message,
            Integer postId
    ) {
        this.success = success;
        this.message = message;
        this.postId = postId;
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
}
