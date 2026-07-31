package CinemaBooking.Group2.dtos.marketing;

public class UpdatePostStatusDTO {
    private boolean published;

    public UpdatePostStatusDTO() {
    }

    public UpdatePostStatusDTO(boolean published) {
        this.published = published;
    }

    public boolean isPublished() {
        return published;
    }

    public void setPublished(boolean published) {
        this.published = published;
    }
}
