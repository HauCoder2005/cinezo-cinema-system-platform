package CinemaBooking.Group2.architecture;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertTrue;

@DisplayName("Phase 05B Comment & Code Cleanliness Enforcement Tests")
public class CommentCleanlinessTest {

    private static final Path SOURCE_ROOT = Paths.get("src/main/java");

    @Test
    @DisplayName("Kiem tra: Khong chua Emoji hoac Banner dividers hoac Edit History tags trong comment")
    void testNoForbiddenCommentArtifacts() throws IOException {
        List<String> violations = new ArrayList<>();

        Pattern emojiPattern = Pattern.compile("[\\x{1F600}-\\x{1F64F}\\x{1F300}-\\x{1F5FF}\\x{1F680}-\\x{1F6FF}\\x{2600}-\\x{26FF}\\x{2700}-\\x{27BF}]");
        Pattern dividerPattern = Pattern.compile("//.*(={4,}|\\*{4,})");
        Pattern editHistoryPattern = Pattern.compile("//.*\\b(REMOVED|SUCCESS|FIXED|Đã sửa|Đã xóa|Logic mới|Code cũ)\\b", Pattern.CASE_INSENSITIVE);
        Pattern ignorePattern = Pattern.compile("//\\s*ignore\\b", Pattern.CASE_INSENSITIVE);
        Pattern todoPattern = Pattern.compile("//.*\\bTODO\\b", Pattern.CASE_INSENSITIVE);

        try (Stream<Path> paths = Files.walk(SOURCE_ROOT)) {
            paths.filter(p -> p.toString().endsWith(".java")).forEach(path -> {
                try {
                    List<String> lines = Files.readAllLines(path);
                    for (int i = 0; i < lines.size(); i++) {
                        String line = lines.get(i);
                        String trimmed = line.trim();

                        if (emojiPattern.matcher(line).find()) {
                            violations.add(path.getFileName() + ":" + (i + 1) + " chứa Emoji trong comment/code");
                        }
                        if (dividerPattern.matcher(line).find()) {
                            violations.add(path.getFileName() + ":" + (i + 1) + " chứa banner divider comment (==== hoặc ****)");
                        }
                        if (editHistoryPattern.matcher(line).find()) {
                            violations.add(path.getFileName() + ":" + (i + 1) + " chứa comment nhật ký chỉnh sửa");
                        }
                        if (ignorePattern.matcher(line).find()) {
                            violations.add(path.getFileName() + ":" + (i + 1) + " chứa comment // ignore không giải thích");
                        }
                        if (todoPattern.matcher(line).find()) {
                            violations.add(path.getFileName() + ":" + (i + 1) + " chứa comment TODO chưa hoàn thành");
                        }
                    }
                } catch (IOException e) {
                    throw new RuntimeException(e);
                }
            });
        }

        assertTrue(violations.isEmpty(), "Phát hiện các comment vi phạm quy tắc Phase 05B:\n" + String.join("\n", violations));
    }

    @Test
    @DisplayName("Kiem tra: Khong chua printStackTrace, System.out.println hoac System.err.println trong src/main/java")
    void testNoConsoleOutputCalls() throws IOException {
        List<String> violations = new ArrayList<>();

        Pattern consolePattern = Pattern.compile("(System\\.out\\.print|System\\.err\\.print|\\.printStackTrace\\(\\))");

        try (Stream<Path> paths = Files.walk(SOURCE_ROOT)) {
            paths.filter(p -> p.toString().endsWith(".java")).forEach(path -> {
                try {
                    List<String> lines = Files.readAllLines(path);
                    for (int i = 0; i < lines.size(); i++) {
                        String line = lines.get(i);
                        if (consolePattern.matcher(line).find()) {
                            violations.add(path.getFileName() + ":" + (i + 1) + " chứa câu lệnh in console/printStackTrace");
                        }
                    }
                } catch (IOException e) {
                    throw new RuntimeException(e);
                }
            });
        }

        assertTrue(violations.isEmpty(), "Phát hiện câu lệnh in console trực tiếp trong production code:\n" + String.join("\n", violations));
    }
}
