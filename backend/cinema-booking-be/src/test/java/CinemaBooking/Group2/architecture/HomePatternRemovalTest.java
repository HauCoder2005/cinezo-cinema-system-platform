package CinemaBooking.Group2.architecture;

import java.io.File;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import CinemaBooking.Group2.repositories.BannerRepository;
import CinemaBooking.Group2.service.BannerService;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class HomePatternRemovalTest {

    @Test
    @DisplayName("Verify BannerService depends directly on BannerRepository via private final field")
    void testBannerServiceDirectDependencyOnBannerRepository() {
        Field[] fields = BannerService.class.getDeclaredFields();
        boolean foundRepoField = false;

        for (Field field : fields) {
            if (Modifier.isStatic(field.getModifiers()) || field.isSynthetic()) {
                continue;
            }
            if (BannerRepository.class.isAssignableFrom(field.getType())) {
                foundRepoField = true;
                int modifiers = field.getModifiers();
                assertTrue(Modifier.isPrivate(modifiers), "BannerRepository field must be private");
                assertTrue(Modifier.isFinal(modifiers), "BannerRepository field must be final");
            }
            assertFalse(field.getType().getName().contains("pattern.Home"),
                    "BannerService must not have a field of type pattern.Home");
        }

        assertTrue(foundRepoField, "BannerService must have a field of type BannerRepository");
    }

    @Test
    @DisplayName("Verify BannerService uses explicit constructor injection for BannerRepository")
    void testBannerServiceConstructorInjection() {
        Constructor<?>[] constructors = BannerService.class.getDeclaredConstructors();
        assertEquals(1, constructors.length, "BannerService must have exactly one constructor");

        Constructor<?> constructor = constructors[0];
        Class<?>[] paramTypes = constructor.getParameterTypes();
        assertEquals(1, paramTypes.length, "BannerService constructor must accept exactly 1 parameter");
        assertEquals(BannerRepository.class, paramTypes[0], "BannerService constructor parameter must be BannerRepository");
    }

    @Test
    @DisplayName("Verify pattern.Home class file no longer exists")
    void testHomeClassFileDoesNotExist() {
        Path homePath = Paths.get("src/main/java/CinemaBooking/Group2/pattern/Home.java");
        assertFalse(Files.exists(homePath), "pattern/Home.java file must be deleted");
    }

    @Test
    @DisplayName("Verify no production source imports CinemaBooking.Group2.pattern.Home")
    void testNoProductionImportsOfHomePattern() throws Exception {
        Path sourceDir = Paths.get("src/main/java");
        if (Files.exists(sourceDir)) {
            try (var stream = Files.walk(sourceDir)) {
                stream.filter(p -> p.toString().endsWith(".java"))
                        .forEach(p -> {
                            try {
                                String content = Files.readString(p);
                                assertFalse(content.contains("import CinemaBooking.Group2.pattern.Home;"),
                                        "File " + p + " must not import CinemaBooking.Group2.pattern.Home");
                            } catch (Exception e) {
                                throw new RuntimeException(e);
                            }
                        });
            }
        }
    }
}
