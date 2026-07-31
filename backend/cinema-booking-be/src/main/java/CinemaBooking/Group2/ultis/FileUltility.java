package CinemaBooking.Group2.ultis;

import java.io.BufferedOutputStream;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Base64;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.multipart.MultipartFile;

public class FileUltility {

	private static final Logger logger = LoggerFactory.getLogger(FileUltility.class);

	public static String uploadFileImage(MultipartFile file, String folderName, String prefix) {
		try {
			String folderUpload = System.getProperty("user.dir") + "/" + folderName;
			createFolder(folderUpload);
			String fileName = System.currentTimeMillis() + file.getOriginalFilename();
			String strpath = String.format("%s/%s", folderUpload, fileName);
			byte[] data = file.getBytes();
			FileOutputStream fout = new FileOutputStream(strpath);
			BufferedOutputStream buf = new BufferedOutputStream(fout);
			buf.write(data);
			buf.flush();
			buf.close();
			String rs = prefix + "/" + fileName;
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi tải lên file ảnh: {}", e.getMessage());
		}
		return "";
	}

	public static String getBase64EncodedImage(String folderName, String imageName) {
		try {
			FileInputStream fin = new FileInputStream(folderName + "/" + imageName);
			byte[] data = fin.readAllBytes();
			fin.close();
			return Base64.getEncoder().encodeToString(data);
		} catch (Exception e) {
			logger.error("Lỗi khi chuyển đổi ảnh sang Base64 cho file {}: {}", imageName, e.getMessage());
		}
		return "";
	}

	public static String deleteFile(String folderName, String fileName) {
		try {
			Path pathFile = Path.of(System.getProperty("user.dir") + "/" + folderName + "/" + fileName);
			Files.delete(pathFile);
		} catch (Exception e) {
			logger.error("Lỗi khi xóa file {}: {}", fileName, e.getMessage());
		}
		return "";
	}

	public static void createFolder(String folderPath) {
		try {
			Path path = Paths.get(folderPath);
			if (!Files.exists(path)) {
				Files.createDirectories(path);
			}
		} catch (Exception e) {
			logger.error("Lỗi khi tạo thư mục {}: {}", folderPath, e.getMessage());
		}
	}
}
