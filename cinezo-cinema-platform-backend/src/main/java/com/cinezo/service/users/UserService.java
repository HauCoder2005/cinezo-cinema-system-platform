package com.cinezo.service.users;

import com.cinezo.service.auth.AuthService;


import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.cinezo.common.dtos.PageResponse;
import com.cinezo.dtos.users.admin.CreateUserRequestDTO;
import com.cinezo.dtos.users.admin.UpdateUserRequestDTO;
import com.cinezo.dtos.users.admin.UserResponseDTO;
import com.cinezo.dtos.users.client.UpdateProfileRequestDTO;
import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.security.AuthUserPrincipal;
import com.cinezo.dtos.auth.UserDTO;

@Service
public class UserService {

	@Value("${app.upload.dir:${user.dir}/uploads}")
	private String uploadDir;

	@Value("${app.upload.public-prefix:/media}")
	private String publicPrefix;

	private static final long MAX_AVATAR_SIZE = 1 * 1024 * 1024; // 1MB
	private static final Set<String> ALLOWED_EXT = Set.of("jpg", "jpeg", "png", "webp");

	private final UserRepository userRepo;
	private final PasswordEncoder encoder;
	private final AuthService authService;

	public UserService(
			UserRepository userRepo,
			PasswordEncoder encoder,
			AuthService authService) {
		this.userRepo = userRepo;
		this.encoder = encoder;
		this.authService = authService;
	}

	public void createUser(CreateUserRequestDTO req) {
		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		String role = principal.role();
		Integer cinemaId = principal.cinemaId();

		if ("ADMIN".equals(role)) {
			if (!"MANAGER".equals(req.getRole()))
				throw new AccessDeniedException("ADMIN chỉ được tạo MANAGER");
			if (req.getCinemaId() == null || req.getCinemaId() <= 0)
				throw new IllegalArgumentException("Phải chọn rạp phụ trách");
			req.setPosition("MANAGER");
		} else if ("MANAGER".equals(role)) {
			if (!"STAFF".equals(req.getRole()))
				throw new AccessDeniedException("MANAGER chỉ được tạo STAFF");
			if (cinemaId == null || !cinemaId.equals(req.getCinemaId()))
				throw new AccessDeniedException("MANAGER chỉ được tạo user trong rạp của mình");
			req.setPosition(requireStaffPosition(req.getPosition()));
		} else {
			throw new AccessDeniedException("Bạn không có quyền tạo user");
		}

		if (userRepo.existsByEmail(req.getEmail()))
			throw new RuntimeException("Email đã tồn tại");

		userRepo.createStaff(req, encoder.encode(req.getPassword()));
	}

	public List<UserResponseDTO> getUsers(Integer roleId, Integer cinemaId) {
		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		if (!"ADMIN".equals(principal.role()) && !"MANAGER".equals(principal.role()))
			throw new AccessDeniedException("Bạn không có quyền xem danh sách user");

        String role = null;
		if ("MANAGER".equals(principal.role())) {
			if (principal.cinemaId() == null)
				throw new RuntimeException("MANAGER chưa được gán rạp");
			role = "STAFF";
			cinemaId = principal.cinemaId();
		} else if (roleId != null) {
            role = userRepo.findRoleNameById(roleId);
        }

		return userRepo.findUsers(role, cinemaId);
	}

	public void updateUser(int id, UpdateUserRequestDTO req) {
		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		User target = userRepo.findById(id);
		if (target == null)
			throw new RuntimeException("User không tồn tại");

		if ("MANAGER".equals(principal.role())) {
			requireManagedStaff(principal, target);
			if (req.getRole() != null && !"STAFF".equals(req.getRole()))
				throw new AccessDeniedException("MANAGER không được đổi phân quyền");
			if (req.getCinemaId() != null && !req.getCinemaId().equals(principal.cinemaId()))
				throw new AccessDeniedException("MANAGER không được chuyển user sang rạp khác");
			if ("MANAGER".equalsIgnoreCase(req.getPosition()))
				throw new RuntimeException("Chức vụ không hợp lệ cho STAFF");
		} else if (!"ADMIN".equals(principal.role())) {
			throw new AccessDeniedException("Bạn không có quyền sửa user");
		}
		if (req.getRole() != null && !"MANAGER".equals(req.getRole()) && !"STAFF".equals(req.getRole())) {
			throw new RuntimeException("Không được gán quyền này");
		}

        if (req.getPassword() != null) {
            req.setPassword(req.getPassword().isBlank() ? null : encoder.encode(req.getPassword()));
        }
		userRepo.updateUser(id, req);
	}

	public void lockUser(int id) {
		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		User target = userRepo.findById(id);
		if (target == null)
			throw new RuntimeException("User không tồn tại");
		requireUserManagementPermission(principal, target);


		UpdateUserRequestDTO req = new UpdateUserRequestDTO();
		req.setIsActive(0);
		userRepo.updateUser(id, req);
	}

	public void unlockUser(int id) {
		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		User target = userRepo.findById(id);
		if (target == null)
			throw new RuntimeException("User không tồn tại");
		requireUserManagementPermission(principal, target);


		UpdateUserRequestDTO req = new UpdateUserRequestDTO();
		req.setIsActive(1);
		userRepo.updateUser(id, req);
	}

	public UserResponseDTO getUserDetail(int id) {
		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		if (!"ADMIN".equals(principal.role()) && !"MANAGER".equals(principal.role()))
			throw new AccessDeniedException("Không có quyền xem user");

		User target = userRepo.findById(id);
		if (target == null)
			throw new RuntimeException("User không tồn tại");

		if ("MANAGER".equals(principal.role())) requireManagedStaff(principal, target);

		return userRepo.findUserDetail(id);
	}

	public User findByEmail(String email) {
		return userRepo.findByEmail(email);
	}

	public User getCurrentAuthenticatedUser() {
		AuthUserPrincipal principal = authService.getPrincipal();
		User user = userRepo.findByEmail(principal.email());
		if (user == null) {
			throw new RuntimeException("User không tồn tại");
		}
		return user;
	}

	public void updateMyProfile(UpdateProfileRequestDTO req) {
		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		User user = userRepo.findByEmail(principal.email());
		if (user == null)
			throw new RuntimeException("User không tồn tại");

		userRepo.updateProfile(user.getId(), req.getFullName(), req.getPhone());
	}

	public String uploadAvatar(MultipartFile file) {
		if (file == null || file.isEmpty())
			throw new RuntimeException("Avatar không được để trống");

		if (file.getSize() > MAX_AVATAR_SIZE)
			throw new RuntimeException("Avatar tối đa 1MB");

		AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication()
				.getPrincipal();

		User user = userRepo.findByEmail(principal.email());
		if (user == null)
			throw new RuntimeException("User không tồn tại");

		Path newAvatarPath = null;

		try {
			newAvatarPath = saveAvatarToFolder(file);
			String newAvatarRel = toRelativePath(newAvatarPath);

			userRepo.updateAvatar(user.getId(), newAvatarRel);

			// XÓA AVATAR CŨ
			if (user.getAvatarUrl() != null && !user.getAvatarUrl().isBlank()) {
				Files.deleteIfExists(resolveUploadPath(user.getAvatarUrl()));
			}

			return toPublicMediaUrl(newAvatarRel);

		} catch (Exception e) {
			if (newAvatarPath != null) {
				try {
					Files.deleteIfExists(newAvatarPath);
				} catch (Exception ignore) {
				}
			}
			throw new RuntimeException("Upload avatar thất bại: " + e.getMessage(), e);
		}
	}

	private Path uploadRoot() {
		Path p = Paths.get(uploadDir);
		if (!p.isAbsolute())
			p = Paths.get(System.getProperty("user.dir")).resolve(p);
		return p.toAbsolutePath().normalize();
	}

	private Path saveAvatarToFolder(MultipartFile file) throws Exception {
		String contentType = file.getContentType();
		if (contentType == null || !contentType.startsWith("image/"))
			throw new RuntimeException("File phải là ảnh");

		String ext = getExtension(file.getOriginalFilename());
		if (!ALLOWED_EXT.contains(ext))
			throw new RuntimeException("Định dạng ảnh không hợp lệ");

		Path root = uploadRoot();
		Path dir = root.resolve("avatar").normalize();
		Files.createDirectories(dir);

		String filename = UUID.randomUUID() + "." + ext;
		Path target = dir.resolve(filename);

		try (InputStream in = file.getInputStream()) {
			Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
		}

		return target;
	}

	private String toRelativePath(Path absolutePath) {
		Path root = uploadRoot();
		return root.relativize(absolutePath.toAbsolutePath().normalize()).toString().replace("\\", "/");
	}

	private Path resolveUploadPath(String relative) {
		if (relative == null || relative.isBlank())
			return null;
		return uploadRoot().resolve(relative).normalize();
	}

	private String toPublicMediaUrl(String relativePath) {
		if (relativePath == null)
			return "";
		String prefix = publicPrefix == null ? "media" : publicPrefix;
		// Remove leading slash if present
		if (prefix.startsWith("/"))
			prefix = prefix.substring(1);
		if (relativePath.startsWith("/"))
			relativePath = relativePath.substring(1);
		return prefix + "/" + relativePath;
	}

	private String getExtension(String filename) {
		if (filename == null)
			return "";
		int dot = filename.lastIndexOf('.');
		if (dot < 0)
			return "";
		return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
	}

	private int getOffset(int page, int perPage) {
		return (page - 1) * perPage;
	}

	public PageResponse<UserDTO> getStaffs(
	        int page,
	        int perPage,
	        String search,
	        Integer cinemaIdParam
	) {

		AuthUserPrincipal p = authService.getPrincipal();

		if ("STAFF".equals(p.role()))
		    throw new AccessDeniedException("Không có quyền");

		List<String> roles;
		Integer cinemaId = null;

		if ("ADMIN".equals(p.role())) {
		    roles = List.of("MANAGER", "STAFF");
		    cinemaId = cinemaIdParam;   // ADMIN được chọn rạp
		} 
		else if ("MANAGER".equals(p.role())) {
		    roles = List.of("STAFF");
		    if (p.cinemaId() == null)
		        throw new AccessDeniedException("MANAGER chưa được gán rạp");
		    cinemaId = p.cinemaId();    // Sử dụng rạp của Manager
		}
		else {
		    throw new AccessDeniedException("Role không hợp lệ");
		}

	    int offset = getOffset(page, perPage);

	    List<UserDTO> list =
	        userRepo.findPagedUsers(
	            roles, cinemaId, search,
	            offset, perPage
	        );

	    int total =
	        userRepo.countUsers(roles, cinemaId, search);
	    
	    return new PageResponse<>(
	        "Lấy danh sách nhân viên thành công",
	        list,
	        new PageResponse.Meta(total, perPage, page)
	    );
	}
	
    public PageResponse<UserDTO> getCustomers(
            int page,
            int perPage,
            String search
    ) {

        AuthUserPrincipal principal = authService.getPrincipal();
        if (!"ADMIN".equals(principal.role()))
            throw new AccessDeniedException("Không có quyền xem khách hàng");

        List<String> roles = List.of("CLIENT");

        int offset = getOffset(page, perPage);

        List<UserDTO> list =
            userRepo.findPagedUsers(
                roles, null, search,
                offset, perPage
            );

        int total =
            userRepo.countUsers(roles, null, search);

        return new PageResponse<>(
            "Lấy danh sách khách hàng thành công",
			list,
			new PageResponse.Meta(total, perPage, page)
        );
    }

    public void createManageUser(CreateUserRequestDTO req, MultipartFile avatar) {

        AuthUserPrincipal principal =
            (AuthUserPrincipal) SecurityContextHolder.getContext()
                .getAuthentication()
                .getPrincipal();

        String role = principal.role();
        Integer cinemaId = principal.cinemaId();

        if ("STAFF".equals(role))
            throw new AccessDeniedException("STAFF không được tạo user");

        if ("ADMIN".equals(role)) {

            if (!"MANAGER".equals(req.getRole()) && !"STAFF".equals(req.getRole()))
                throw new RuntimeException("ADMIN chỉ được tạo MANAGER hoặc STAFF");

            if (req.getCinemaId() == null || req.getCinemaId() <= 0)
                throw new RuntimeException("Phải chọn rạp");

            req.setPosition("MANAGER".equals(req.getRole())
                    ? "MANAGER" : requireStaffPosition(req.getPosition()));

        } else if ("MANAGER".equals(role)) {

            if (!"STAFF".equals(req.getRole()))
                throw new AccessDeniedException("MANAGER chỉ được tạo STAFF");
			if (cinemaId == null)
				throw new RuntimeException("MANAGER chưa được gán rạp");

            // Áp dụng rạp chiếu của Manager đang thực hiện thao tác
            req.setCinemaId(cinemaId);
            req.setPosition(requireStaffPosition(req.getPosition()));
        } else {
            throw new AccessDeniedException("Bạn không có quyền tạo user");
        }

        if (userRepo.existsByEmail(req.getEmail()))
            throw new RuntimeException("Email đã tồn tại");

        if (avatar != null && !avatar.isEmpty()) {
            try {
                Path newAvatarPath = saveAvatarToFolder(avatar);
                String newAvatarRel = toRelativePath(newAvatarPath);
                // store relative path (same as createUser/updateUser)
                req.setAvatarUrl(newAvatarRel);
            } catch (Exception e) {
                throw new RuntimeException("Upload avatar thất bại: " + e.getMessage(), e);
            }
        }

        userRepo.createStaff(req, encoder.encode(req.getPassword()));
    }

    public void updateManageUser(int id, UpdateUserRequestDTO req,MultipartFile avatar) {
        AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        
        User target = userRepo.findById(id);
        if (target == null)
            throw new RuntimeException("User không tồn tại");

        if ("STAFF".equals(principal.role()))
            throw new RuntimeException("STAFF không được chỉnh sửa user");

        requireUserManagementPermission(principal, target);

        if ("MANAGER".equals(principal.role())) {
            if (req.getRole() != null && !req.getRole().equals(target.getRoleName()))
            throw new AccessDeniedException("MANAGER không được đổi phân quyền");

            if (req.getCinemaId() != null && !principal.cinemaId().equals(req.getCinemaId()))
                throw new AccessDeniedException("MANAGER không được chuyển user sang rạp khác");

            req.setCinemaId(principal.cinemaId());
        }

        String nextRole = req.getRole() != null ? req.getRole() : target.getRoleName();
        if (!"MANAGER".equals(nextRole) && !"STAFF".equals(nextRole))
            throw new RuntimeException("Chỉ hỗ trợ cập nhật MANAGER hoặc STAFF");

        Integer nextCinemaId = req.getCinemaId() != null
                ? req.getCinemaId()
                : (target.getCinemaId() > 0 ? target.getCinemaId() : null);

        if (nextCinemaId == null || nextCinemaId <= 0)
            throw new RuntimeException("Phải chọn rạp phụ trách");

        req.setCinemaId(nextCinemaId);

        if ("MANAGER".equals(nextRole)) {
            if (!"ADMIN".equals(principal.role()))
                throw new AccessDeniedException("Chỉ ADMIN được gán quyền MANAGER");

            req.setRole("MANAGER");
            req.setPosition("MANAGER");
        } else {
            String nextPosition = req.getPosition();
            if (nextPosition == null || nextPosition.isBlank()) {
                nextPosition = target.getPosition() != null ? target.getPosition().name() : null;
            }

            if (nextPosition == null || nextPosition.isBlank() || "MANAGER".equalsIgnoreCase(nextPosition))
                throw new RuntimeException("STAFF phải có chức vụ hợp lệ");

            req.setRole("STAFF");
            req.setPosition(nextPosition.toUpperCase(Locale.ROOT));
        }
        
        if (req.getPassword() != null && !req.getPassword().isBlank()) {
            String hashedPassword = encoder.encode(req.getPassword());
            req.setPassword(hashedPassword);
        }
        if (avatar != null && !avatar.isEmpty()) {
            Path newAvatarPath = null;
            
            try {
                newAvatarPath = saveAvatarToFolder(avatar);
                String newAvatarRel = toRelativePath(newAvatarPath);
                // store relative path (same as createUser/updateUser)
                req.setAvatarUrl(newAvatarRel);
                // delete old avatar file of the target user
                if (target.getAvatarUrl() != null && !target.getAvatarUrl().isBlank()) {
                    Files.deleteIfExists(resolveUploadPath(target.getAvatarUrl()));
                }
            } catch (Exception e) {
                if (newAvatarPath != null) {
                    try {
                        Files.deleteIfExists(newAvatarPath);
                    } catch (Exception ignore) {
                    }
                }
                throw new RuntimeException("Upload avatar thất bại: " + e.getMessage(), e);
            }
        }
        userRepo.updateUser(id, req);
    }

    public void lockManageUser(int id) {
        AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();

        User target = userRepo.findById(id);
        if (target == null)
            throw new RuntimeException("User không tồn tại");

        requireUserManagementPermission(principal, target);

        UpdateUserRequestDTO req = new UpdateUserRequestDTO();
        req.setIsActive(0);
        userRepo.updateUser(id, req);
    }

    public void unlockManageUser(int id) {
        AuthUserPrincipal principal = (AuthUserPrincipal) SecurityContextHolder.getContext().getAuthentication().getPrincipal();

        User target = userRepo.findById(id);
        if (target == null)
            throw new RuntimeException("User không tồn tại");

        requireUserManagementPermission(principal, target);

        UpdateUserRequestDTO req = new UpdateUserRequestDTO();
        req.setIsActive(1);
        userRepo.updateUser(id, req);
    }

    private void requireUserManagementPermission(AuthUserPrincipal principal, User target) {
        if ("ADMIN".equals(principal.role())) return;
        if ("MANAGER".equals(principal.role())) {
            requireManagedStaff(principal, target);
            return;
        }
        throw new AccessDeniedException("Bạn không có quyền quản lý user");
    }

    private void requireManagedStaff(AuthUserPrincipal principal, User target) {
        if (principal.cinemaId() == null || !"STAFF".equals(target.getRoleName())
                || principal.cinemaId() != target.getCinemaId()) {
            throw new AccessDeniedException("MANAGER chỉ được quản lý STAFF cùng rạp");
        }
    }

    private String requireStaffPosition(String position) {
        if (position == null || position.isBlank())
            throw new RuntimeException("STAFF phải có chức vụ hợp lệ");
        try {
            User.UserPosition value = User.UserPosition.valueOf(position.trim().toUpperCase(Locale.ROOT));
            if (value == User.UserPosition.MANAGER)
                throw new IllegalArgumentException();
            return value.name();
        } catch (IllegalArgumentException ex) {
            throw new RuntimeException("Chức vụ STAFF không hợp lệ");
        }
    }


}
