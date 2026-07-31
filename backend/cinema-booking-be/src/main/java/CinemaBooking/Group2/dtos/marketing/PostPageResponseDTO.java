package CinemaBooking.Group2.dtos.marketing;

import java.util.List;

public class PostPageResponseDTO {

    private List<ResponsePostDTO> data;
    private long totalItems;
    private int page;
    private int pageSize;
    private int totalPages;

    public PostPageResponseDTO() {
    }

    public PostPageResponseDTO(
            List<ResponsePostDTO> data,
            long totalItems,
            int page,
            int pageSize,
            int totalPages
    ) {
        this.data = data;
        this.totalItems = totalItems;
        this.page = page;
        this.pageSize = pageSize;
        this.totalPages = totalPages;
    }

    public List<ResponsePostDTO> getData() {
        return data;
    }

    public void setData(List<ResponsePostDTO> data) {
        this.data = data;
    }

    public long getTotalItems() {
        return totalItems;
    }

    public void setTotalItems(long totalItems) {
        this.totalItems = totalItems;
    }

    public int getPage() {
        return page;
    }

    public void setPage(int page) {
        this.page = page;
    }

    public int getPageSize() {
        return pageSize;
    }

    public void setPageSize(int pageSize) {
        this.pageSize = pageSize;
    }

    public int getTotalPages() {
        return totalPages;
    }

    public void setTotalPages(int totalPages) {
        this.totalPages = totalPages;
    }
}
