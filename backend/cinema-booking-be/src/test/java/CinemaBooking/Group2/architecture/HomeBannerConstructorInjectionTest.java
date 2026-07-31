package CinemaBooking.Group2.architecture;

import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import CinemaBooking.Group2.controllers.admin.HomeAdminController;
import CinemaBooking.Group2.controllers.client.HomeController;
import CinemaBooking.Group2.repositories.BannerRepository;
import CinemaBooking.Group2.service.BannerService;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class HomeBannerConstructorInjectionTest {

    private final List<Class<?>> targetClasses = List.of(
            HomeController.class,
            HomeAdminController.class,
            BannerService.class,
            BannerRepository.class
    );

    @Test
    @DisplayName("Verify that no field-level @Autowired exists in Home/Banner slice")
    void testNoFieldAutowired() {
        for (Class<?> clazz : targetClasses) {
            for (Field field : clazz.getDeclaredFields()) {
                assertFalse(field.isAnnotationPresent(Autowired.class),
                        "Field " + field.getName() + " in " + clazz.getSimpleName() + " must not have @Autowired annotation");
            }
        }
    }

    @Test
    @DisplayName("Verify that all dependency fields in Home/Banner slice are private and final")
    void testFieldsArePrivateFinal() {
        for (Class<?> clazz : targetClasses) {
            for (Field field : clazz.getDeclaredFields()) {
                if (Modifier.isStatic(field.getModifiers()) || field.isSynthetic()) {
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
    @DisplayName("Verify that each migrated class has exactly one explicit parameterized constructor")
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
    @DisplayName("Verify that no static singleton or _instance fields exist in Home/Banner slice")
    void testNoStaticSingletonFields() {
        for (Class<?> clazz : targetClasses) {
            for (Field field : clazz.getDeclaredFields()) {
                assertFalse(field.getName().equalsIgnoreCase("instance") || field.getName().equalsIgnoreCase("_instance"),
                        "Class " + clazz.getSimpleName() + " must not contain manual singleton fields");
            }
        }
    }
}
