package CinemaBooking.Group2.architecture;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import CinemaBooking.Group2.mappers.ComboItemMapper;
import CinemaBooking.Group2.service.BannerService;
import CinemaBooking.Group2.service.MarketingService;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PatternLayerRemovalTest {

    private final List<Class<?>> refactoredServices = List.of(
            MarketingService.class,
            BannerService.class,
            ComboItemMapper.class
    );

    @Test
    @DisplayName("Verify pattern directory and proxy files no longer exist")
    void testPatternFilesDoNotExist() {
        Path patternDir = Paths.get("src/main/java/CinemaBooking/Group2/pattern");
        assertFalse(Files.exists(patternDir), "pattern directory must be deleted when empty");

        Path concessionsPath = Paths.get("src/main/java/CinemaBooking/Group2/pattern/Concessions.java");
        Path marketingPath = Paths.get("src/main/java/CinemaBooking/Group2/pattern/Marketing.java");
        Path dashboardPath = Paths.get("src/main/java/CinemaBooking/Group2/pattern/DashboardNReport.java");
        Path staffPatternPath = Paths.get("src/main/java/CinemaBooking/Group2/pattern/StaffSchedulePattern.java");

        assertFalse(Files.exists(concessionsPath), "Concessions.java must be deleted");
        assertFalse(Files.exists(marketingPath), "Marketing.java must be deleted");
        assertFalse(Files.exists(dashboardPath), "DashboardNReport.java must be deleted");
        assertFalse(Files.exists(staffPatternPath), "StaffSchedulePattern.java must be deleted");
    }

    @Test
    @DisplayName("Verify no production source imports CinemaBooking.Group2.pattern")
    void testNoProductionImportsOfPatternPackage() throws Exception {
        Path sourceDir = Paths.get("src/main/java");
        if (Files.exists(sourceDir)) {
            try (var stream = Files.walk(sourceDir)) {
                stream.filter(p -> p.toString().endsWith(".java"))
                        .forEach(p -> {
                            try {
                                String content = Files.readString(p);
                                assertFalse(content.contains("import CinemaBooking.Group2.pattern."),
                                        "File " + p + " must not import CinemaBooking.Group2.pattern.*");
                            } catch (Exception e) {
                                throw new RuntimeException(e);
                            }
                        });
            }
        }
    }

    @Test
    @DisplayName("Verify refactored services use private final repository fields")
    void testRefactoredServicesUsePrivateFinalFields() {
        for (Class<?> clazz : refactoredServices) {
            for (Field field : clazz.getDeclaredFields()) {
                if (Modifier.isStatic(field.getModifiers()) || field.isSynthetic()) {
                    continue;
                }
                int modifiers = field.getModifiers();
                assertTrue(Modifier.isPrivate(modifiers), "Field " + field.getName() + " in " + clazz.getSimpleName() + " must be private");
                assertTrue(Modifier.isFinal(modifiers), "Field " + field.getName() + " in " + clazz.getSimpleName() + " must be final");
                assertFalse(field.getType().getName().contains("CinemaBooking.Group2.pattern"),
                        "Field " + field.getName() + " in " + clazz.getSimpleName() + " must not depend on pattern package");
            }
        }
    }

    @Test
    @DisplayName("Verify refactored services use explicit constructor injection without field @Autowired")
    void testRefactoredServicesConstructorInjection() {
        for (Class<?> clazz : refactoredServices) {
            for (Field field : clazz.getDeclaredFields()) {
                assertFalse(field.isAnnotationPresent(Autowired.class),
                        "Field " + field.getName() + " in " + clazz.getSimpleName() + " must not use @Autowired");
            }
            Constructor<?>[] constructors = clazz.getDeclaredConstructors();
            assertTrue(constructors.length > 0, "Class " + clazz.getSimpleName() + " must have a constructor");
            assertTrue(constructors[0].getParameterCount() > 0, "Constructor in " + clazz.getSimpleName() + " must accept parameters");
        }
    }
}
