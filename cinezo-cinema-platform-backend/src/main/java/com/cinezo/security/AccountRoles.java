package com.cinezo.security;

import java.util.Set;

/** Database role groups decide credential type; API permissions remain in SecurityConfig. */
public final class AccountRoles {
    public static final Set<String> EMPLOYEE_ROLES = Set.of("ADMIN", "MANAGER", "STAFF");
    public static final Set<String> CUSTOMER_ROLES = Set.of("CLIENT");

    private AccountRoles() {}

    public static boolean isEmployee(String role) {
        return role != null && EMPLOYEE_ROLES.contains(role);
    }

    public static boolean isCustomer(String role) {
        return role != null && CUSTOMER_ROLES.contains(role);
    }
}
