package CinemaBooking.Group2.architecture;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import CinemaBooking.Group2.controllers.admin.MovieController;
import CinemaBooking.Group2.controllers.client.MoviePublicController;
import CinemaBooking.Group2.repositories.MovieRepository;
import CinemaBooking.Group2.service.MovieService;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MovieConstructorInjectionTest {

    private final List<Class<?>> targetClasses = List.of(
            MovieController.class,
            MoviePublicController.class,
            MovieService.class,
            MovieRepository.class
    );

    @Test
    @DisplayName("Verify that no field-level @Autowired exists in Movie slice")
    void testNoFieldAutowired() {
        for (Class<?> clazz : targetClasses) {
            for (Field field : clazz.getDeclaredFields()) {
                assertFalse(field.isAnnotationPresent(Autowired.class),
                        "Field " + field.getName() + " in " + clazz.getSimpleName() + " must not have @Autowired annotation");
            }
        }
    }

    @Test
    @DisplayName("Verify that dependency fields in Movie slice are private and final")
    void testDependencyFieldsArePrivateFinal() {
        for (Class<?> clazz : targetClasses) {
            for (Field field : clazz.getDeclaredFields()) {
                // Ignore static/synthetic fields or configuration properties injected via @Value
                if (Modifier.isStatic(field.getModifiers()) || field.isSynthetic() || field.getName().equals("uploadDir") || field.getName().equals("publicPrefix")) {
                    continue;
                }
                int modifiers = field.getModifiers();
                assertTrue(Modifier.isPrivate(modifiers),
                        "Field " + field.getName() + " in " + clazz.getSimpleName() + " must be private");
                assertTrue(Modifier.isFinal(modifiers),
                        "Field " + field.getName() + " in " + clazz.getSimpleName() + " must be final");
            }
        }
    }

    @Test
    @DisplayName("Verify that each class in Movie slice has an explicit parameterized constructor")
    void testConstructorInjectionPresent() {
        for (Class<?> clazz : targetClasses) {
            Constructor<?>[] constructors = clazz.getDeclaredConstructors();
            assertTrue(constructors.length > 0, "Class " + clazz.getSimpleName() + " must have a constructor");
            Constructor<?> constructor = constructors[0];
            assertTrue(constructor.getParameterCount() > 0,
                    "Constructor in " + clazz.getSimpleName() + " must accept required dependencies");
        }
    }

    @Test
    @DisplayName("Verify that no static singleton or _instance fields exist in Movie slice")
    void testNoStaticSingletonFields() {
        for (Class<?> clazz : targetClasses) {
            for (Field field : clazz.getDeclaredFields()) {
                assertFalse(field.getName().equalsIgnoreCase("instance") || field.getName().equalsIgnoreCase("_instance"),
                        "Class " + clazz.getSimpleName() + " must not contain manual singleton fields");
            }
        }
    }
}
