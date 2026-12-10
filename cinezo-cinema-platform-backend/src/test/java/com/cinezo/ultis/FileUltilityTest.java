package com.cinezo.ultis;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class FileUltilityTest {
    private Path folder;
    private String relativeFolder;

    @BeforeEach
    void createFolder() throws IOException {
        folder = Files.createTempDirectory(Path.of("target"), "image-upload-");
        relativeFolder = Path.of(System.getProperty("user.dir")).toAbsolutePath().normalize()
                .relativize(folder.toAbsolutePath().normalize()).toString();
    }

    @AfterEach
    void removeFolder() throws IOException {
        try (var paths = Files.walk(folder)) {
            for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) {
                Files.deleteIfExists(path);
            }
        }
    }

    @Test
    void uploadFileImage_streamsImageWithoutUsingClientFileNameOrByteArray() throws IOException {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 1, 2, 3, 4};
        MockMultipartFile file = new MockMultipartFile("image", "../../evil.php", "application/octet-stream", png) {
            @Override
            public byte[] getBytes() {
                throw new AssertionError("Upload must not buffer the entire file");
            }

            @Override
            public InputStream getInputStream() {
                return new ByteArrayInputStream(png);
            }
        };

        String stored = FileUltility.uploadFileImage(file, relativeFolder, "banner");

        assertTrue(stored.matches("banner/[0-9a-f-]{36}\\.png"));
        assertArrayEquals(png, Files.readAllBytes(folder.resolve(stored.substring("banner/".length()))));
    }

    @Test
    void uploadFileImage_rejectsNonImageWithoutLeavingFile() throws IOException {
        MockMultipartFile file = new MockMultipartFile("image", "photo.jpg", "image/jpeg", "not an image".getBytes());

        assertThrows(IllegalArgumentException.class,
                () -> FileUltility.uploadFileImage(file, relativeFolder, "banner"));
        try (var files = Files.list(folder)) {
            assertEquals(0, files.count());
        }
    }

    @Test
    void uploadFileImage_removesPartialFileWhenStreamFails() throws IOException {
        byte[] pngHeader = {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10, 1, 2, 3, 4};
        MockMultipartFile file = new MockMultipartFile("image", "photo.png", "image/png", pngHeader) {
            @Override
            public InputStream getInputStream() {
                return new InputStream() {
                    private int position;

                    @Override
                    public int read() throws IOException {
                        if (position >= pngHeader.length) {
                            throw new IOException("Stream interrupted");
                        }
                        return pngHeader[position++] & 0xff;
                    }
                };
            }
        };

        assertThrows(IllegalStateException.class,
                () -> FileUltility.uploadFileImage(file, relativeFolder, "banner"));
        try (var files = Files.list(folder)) {
            assertEquals(0, files.count());
        }
    }

    @Test
    void deleteFile_rejectsTraversalAndDeletesOnlyNamedImage() throws IOException {
        Path image = folder.resolve("photo.jpg");
        Files.write(image, new byte[] {1});

        assertFalse(FileUltility.deleteFile(relativeFolder, "banner", "banner/../photo.jpg"));
        assertTrue(Files.exists(image));

        assertFalse(FileUltility.deleteFile(relativeFolder, "banner", "other/photo.jpg"));
        assertTrue(FileUltility.deleteFile(relativeFolder, "banner", "banner/photo.jpg"));
        assertFalse(Files.exists(image));
    }
}
