package com.cinezo.ultis;

import java.io.IOException;
import java.io.PushbackInputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.multipart.MultipartFile;

public final class FileUltility {

    private static final Logger logger = LoggerFactory.getLogger(FileUltility.class);

    private FileUltility() {
    }

    public static String uploadFileImage(MultipartFile file, String folderName, String prefix) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Image file is required");
        }
        requirePrefix(prefix);
        Path folder = uploadFolder(folderName);
        Path target = null;
        try (PushbackInputStream input = new PushbackInputStream(file.getInputStream(), 12)) {
            byte[] header = input.readNBytes(12);
            String extension = imageExtension(header);
            if (extension == null) {
                throw new IllegalArgumentException("Unsupported image content");
            }
            input.unread(header);
            Files.createDirectories(folder);
            target = folder.resolve(UUID.randomUUID() + "." + extension);
            Files.copy(input, target);
            return prefix + "/" + target.getFileName();
        } catch (IOException | RuntimeException e) {
            if (target != null) {
                try {
                    Files.deleteIfExists(target);
                } catch (IOException cleanupError) {
                    e.addSuppressed(cleanupError);
                }
            }
            if (e instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new IllegalStateException("Could not save image", e);
        }
    }

    private static String imageExtension(byte[] h) {
        if (h.length >= 3 && (h[0] & 0xff) == 0xff && (h[1] & 0xff) == 0xd8 && (h[2] & 0xff) == 0xff) {
            return "jpg";
        }
        if (h.length >= 8 && (h[0] & 0xff) == 0x89 && h[1] == 'P' && h[2] == 'N'
                && h[3] == 'G' && (h[4] & 0xff) == 0x0d && (h[5] & 0xff) == 0x0a
                && (h[6] & 0xff) == 0x1a && (h[7] & 0xff) == 0x0a) {
            return "png";
        }
        if (h.length >= 12 && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') {
            return "webp";
        }
        return null;
    }

    public static boolean deleteFile(String folderName, String prefix, String storedPath) {
        requirePrefix(prefix);
        String expectedPrefix = prefix + "/";
        if (storedPath == null || !storedPath.startsWith(expectedPrefix)) {
            return false;
        }
        try {
            String fileName = requireFileName(storedPath.substring(expectedPrefix.length()));
            return Files.deleteIfExists(uploadFolder(folderName).resolve(fileName));
        } catch (IOException | IllegalArgumentException e) {
            logger.warn("Could not delete image {}: {}", storedPath, e.getMessage());
            return false;
        }
    }

    private static String requireFileName(String name) {
        if (name == null || name.isBlank() || name.equals(".") || name.equals("..")
                || name.contains("/") || name.contains("\\")) {
            throw new IllegalArgumentException("Invalid image name");
        }
        return name;
    }

    private static void requirePrefix(String prefix) {
        if (prefix == null || prefix.isBlank() || prefix.endsWith("/")) {
            throw new IllegalArgumentException("Invalid image prefix");
        }
    }

    private static Path uploadFolder(String folderName) {
        if (folderName == null || folderName.isBlank()) {
            throw new IllegalArgumentException("Invalid upload folder");
        }
        Path root = Path.of(System.getProperty("user.dir")).toAbsolutePath().normalize();
        Path folder = root.resolve(folderName).normalize();
        if (!folder.startsWith(root) || folder.equals(root)) {
            throw new IllegalArgumentException("Invalid upload folder");
        }
        return folder;
    }
}
