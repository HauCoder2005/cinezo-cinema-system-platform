package com.cinezo.security;

import static org.junit.jupiter.api.Assertions.*;

import java.time.*;
import java.util.Properties;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.cinezo.repositories.auth.EmployeeSessionRepository;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.service.auth.EmployeeSessionService;

@EnabledIfEnvironmentVariable(named = "PG_TEST_DB_URL", matches = "jdbc:postgresql://.*")
class AuthMigrationPostgres2026_12_24Test {
    private DriverManagerDataSource dataSource;
    private JdbcTemplate jdbc;
    private String schema;

    @BeforeEach
    void isolatedSchema() {
        schema = "auth_migration_" + UUID.randomUUID().toString().replace("-", "");
        dataSource = new DriverManagerDataSource(System.getenv("PG_TEST_DB_URL"),
                System.getenv("PG_TEST_DB_USERNAME"), System.getenv("PG_TEST_DB_PASSWORD"));
        new JdbcTemplate(dataSource).execute("CREATE SCHEMA " + schema);
        Properties properties = new Properties(); properties.setProperty("currentSchema", schema);
        dataSource.setConnectionProperties(properties);
        jdbc = new JdbcTemplate(dataSource);
    }

    @AfterEach
    void removeOnlyThisTestsSchema() {
        jdbc.execute("DROP SCHEMA " + schema + " CASCADE");
    }

    private void migrate(String target) {
        Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema)
                .locations("classpath:db/migration/postgresql").target(MigrationVersion.fromVersion(target))
                .load().migrate();
    }

    private void assertVersionFour() {
        assertEquals("4", Flyway.configure().dataSource(dataSource).schemas(schema).defaultSchema(schema)
                .locations("classpath:db/migration/postgresql").load().info().current().getVersion().toString());
        assertNull(jdbc.queryForObject("SELECT to_regclass('refresh_tokens')", String.class));
        assertNotNull(jdbc.queryForObject("SELECT to_regclass('employee_sessions')", String.class));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM \"user\" WHERE auth_version <> 0", Integer.class));
        assertEquals(2, jdbc.queryForObject("""
                SELECT COUNT(*) FROM pg_indexes WHERE schemaname = ?
                AND indexname IN ('ix_employee_sessions_user_id', 'ix_employee_sessions_expires_at')
                """, Integer.class, schema));
        assertEquals(3, jdbc.queryForObject("""
                SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = ?
                AND table_name = 'employee_sessions' AND data_type = 'timestamp with time zone'
                AND is_nullable = 'NO'
                """, Integer.class, schema));
    }

    @Test
    void migrationsFromEmptyDatabaseReachV4() {
        migrate("4");
        assertVersionFour();
    }

    @Test
    void migrationFromV3PreservesUsersAndDropsStoredRefreshTokens() {
        migrate("3");
        int user = jdbc.queryForObject("SELECT id FROM \"user\" WHERE email = 'admin@gmail.com'", Integer.class);
        jdbc.update("INSERT INTO refresh_tokens(user_id, token_hash, expires_at) VALUES (?, ?, ?)",
                user, "migration-test-digest", LocalDateTime.of(2026, 12, 25, 0, 0));
        jdbc.update("INSERT INTO oauth_identity(user_id, provider, provider_subject) VALUES (?, 'google', 'linked')", user);
        migrate("4");
        assertVersionFour();
        assertEquals(user, jdbc.queryForObject("SELECT id FROM \"user\" WHERE email = 'admin@gmail.com'", Integer.class));
        assertEquals(user, jdbc.queryForObject("SELECT user_id FROM oauth_identity WHERE provider_subject = 'linked'", Integer.class));
    }

    @Test
    void employeeSessionRepositorySqlRunsOnPostgresAndRevokesByVersion() {
        migrate("4");
        UserRepository users = new UserRepository(jdbc);
        var user = users.findByEmail("admin@gmail.com");
        assertNotNull(user);
        var now = Instant.parse("2026-12-24T00:00:00Z");
        var repository = new EmployeeSessionRepository(jdbc);
        var sessions = new EmployeeSessionService(repository, Clock.fixed(now, ZoneOffset.UTC),
                Duration.ofMinutes(30), Duration.ofHours(8));
        String raw = sessions.create(user, "JUnit", "127.0.0.1");
        assertTrue(sessions.authenticate(raw).isPresent());
        jdbc.update("UPDATE employee_sessions SET last_seen_at = ?", now.minusSeconds(600).atOffset(ZoneOffset.UTC));
        assertTrue(sessions.authenticate(raw).isPresent());
        assertEquals(now, jdbc.queryForObject("SELECT last_seen_at FROM employee_sessions", OffsetDateTime.class).toInstant());
        users.updatePassword(user.getId(), "changed-password");
        assertTrue(sessions.authenticate(raw).isEmpty());
        sessions.revoke(raw);
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM employee_sessions", Integer.class));
        sessions.create(users.findById(user.getId()), null, null);
        assertEquals(1, repository.deleteExpired(now.plusSeconds(1800), now));
    }
}
