package CinemaBooking.Group2.service;

import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import CinemaBooking.Group2.dtos.home.BannerResponseDTO;
import CinemaBooking.Group2.mappers.BannerMapper;
import CinemaBooking.Group2.models.Banner;
import CinemaBooking.Group2.models.Banner.BannerPosition;
import CinemaBooking.Group2.repositories.BannerRepository;

@Service
@Transactional(readOnly = true)
public class BannerService {

    private static final String MESSAGE_CREATED = "created";
    private static final String MESSAGE_UPDATED = "updated";
    private static final String MESSAGE_DELETED = "delete";
    private static final String MESSAGE_ERROR = "error";

    private final BannerRepository bannerRepository;

    public BannerService(BannerRepository bannerRepository) {
        this.bannerRepository = bannerRepository;
    }

    /**
     * Lấy toàn bộ banner phục vụ trang quản trị.
     */
    public List<BannerResponseDTO> getBanner() {
        List<Banner> banners = bannerRepository.getAll();
        return mapToResponseDTOs(banners);
    }

    /**
     * Tìm banner theo đường dẫn liên kết.
     */
    public List<BannerResponseDTO> getBanner(String linkUrl) {
        if (linkUrl == null || linkUrl.isBlank()) {
            return Collections.emptyList();
        }

        List<Banner> banners =
                bannerRepository.findByLinkUrl(linkUrl.trim());

        return mapToResponseDTOs(banners);
    }

    /**
     * Lấy banner đang hoạt động theo vị trí để hiển thị ngoài trang chủ.
     */
    public List<BannerResponseDTO> getBannerByPosition(
            BannerPosition position,
            int count
    ) {
        if (position == null || count <= 0) {
            return Collections.emptyList();
        }

        List<Banner> banners =
                bannerRepository.findActiveByPosition(position, count);

        return mapToResponseDTOs(banners);
    }

    /**
     * Lấy thông tin chi tiết banner theo ID.
     */
    public Banner getBannerById(int id) {
        if (id <= 0) {
            return null;
        }

        return bannerRepository.findById(id).orElse(null);
    }

    /**
     * Thêm banner mới.
     */
    @Transactional
    public BannerResponseDTO addBanner(Banner banner) {
        int affectedRows = bannerRepository.create(banner);

        return createActionResponse(
                affectedRows == 1
                        ? MESSAGE_CREATED
                        : MESSAGE_ERROR
        );
    }

    /**
     * Cập nhật thông tin banner.
     */
    @Transactional
    public BannerResponseDTO updateBanner(Banner banner) {
        int affectedRows = bannerRepository.update(banner);

        return createActionResponse(
                affectedRows == 1
                        ? MESSAGE_UPDATED
                        : MESSAGE_ERROR
        );
    }

    /**
     * Xóa banner theo ID.
     */
    @Transactional
    public BannerResponseDTO deleteBanner(int id) {
        if (id <= 0) {
            return createActionResponse(MESSAGE_ERROR);
        }

        int affectedRows = bannerRepository.delete(id);

        return createActionResponse(
                affectedRows == 1
                        ? MESSAGE_DELETED
                        : MESSAGE_ERROR
        );
    }

    /**
     * Chuyển danh sách Banner thành danh sách DTO trả về cho client.
     */
    private List<BannerResponseDTO> mapToResponseDTOs(
            List<Banner> banners
    ) {
        if (banners == null || banners.isEmpty()) {
            return Collections.emptyList();
        }

        return banners.stream()
                .map(BannerMapper::toResponseDTO)
                .collect(Collectors.toList());
    }

    /**
     * Tạo DTO phản hồi cho các thao tác thêm, sửa và xóa.
     */
    private BannerResponseDTO createActionResponse(String message) {
        BannerResponseDTO response = new BannerResponseDTO();
        response.setMessage(message);
        return response;
    }
}
