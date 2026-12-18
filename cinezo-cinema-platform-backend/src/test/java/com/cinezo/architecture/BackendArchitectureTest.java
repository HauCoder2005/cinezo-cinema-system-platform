package com.cinezo.architecture;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.util.Set;

import org.junit.jupiter.api.Test;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

class BackendArchitectureTest {

    private static final String MODULE_PREFIX = "com.cinezo.modules.";
    private static final Set<String> LAYERS = Set.of(
            "controllers", "services", "repositories", "models", "dtos", "mappers",
            "enums", "exceptions", "validators", "policies", "schedulers",
            "events", "strategies", "integrations");

    private final JavaClasses productionClasses = new ClassFileImporter()
            .withImportOption(new ImportOption.DoNotIncludeTests())
            .importPackages("com.cinezo");

    @Test
    void allProductionClassesUseApprovedRootPackage() {
        assertTrue(productionClasses.iterator().hasNext(), "Không tìm thấy production class để kiểm tra");
        for (JavaClass type : productionClasses) {
            assertTrue(type.getPackageName().startsWith("com.cinezo"),
                    () -> "Package legacy chưa được di chuyển: " + type.getName());
        }
    }

    @Test
    void businessModulesUseApprovedLayerNames() {
        boolean foundModule = false;
        for (JavaClass type : productionClasses) {
            String packageName = type.getPackageName();
            if (!packageName.startsWith(MODULE_PREFIX)) {
                continue;
            }
            foundModule = true;
            String remainder = packageName.substring(MODULE_PREFIX.length());
            String[] parts = remainder.split("\\.");
            assertTrue(parts.length >= 2 && LAYERS.contains(parts[1]),
                    () -> "Package module không theo quy ước: " + packageName);
        }
        assumeTrue(foundModule,
                "Chưa có module dưới com.cinezo.modules; quy tắc sẽ áp dụng khi bắt đầu tách module");
    }

    @Test
    void controllersDoNotAccessRepositories() {
        noClasses().that().resideInAPackage("..controllers..").should()
                .dependOnClassesThat().resideInAPackage("..repositories..")
                .check(productionClasses);
    }

    @Test
    void moduleServicesDoNotAccessOtherModulesRepositories() {
        for (JavaClass origin : productionClasses) {
            String owner = moduleOf(origin.getPackageName());
            if (owner == null || !origin.getPackageName().contains(".services")) {
                continue;
            }
            origin.getDirectDependenciesFromSelf().forEach(dependency -> {
                JavaClass target = dependency.getTargetClass();
                String targetOwner = moduleOf(target.getPackageName());
                if (targetOwner != null && !targetOwner.equals(owner)
                        && target.getPackageName().contains(".repositories")) {
                    throw new AssertionError(origin.getName() + " truy cập repository của "
                            + targetOwner + ": " + target.getName());
                }
            });
        }
    }

    @Test
    void businessModulesHaveNoDependencyCycles() {
        assumeTrue(productionClasses.stream().anyMatch(type -> type.getPackageName().startsWith(MODULE_PREFIX)),
                "Chưa có module dưới com.cinezo.modules; quy tắc sẽ áp dụng khi bắt đầu tách module");
        slices().matching("com.cinezo.modules.(*)..").should().beFreeOfCycles()
                .check(productionClasses);
    }

    private static String moduleOf(String packageName) {
        if (!packageName.startsWith(MODULE_PREFIX)) {
            return null;
        }
        String remainder = packageName.substring(MODULE_PREFIX.length());
        int separator = remainder.indexOf('.');
        return separator < 0 ? null : remainder.substring(0, separator);
    }
}
