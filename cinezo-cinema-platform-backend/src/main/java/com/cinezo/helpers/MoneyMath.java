package com.cinezo.helpers;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class MoneyMath {
    private MoneyMath() {}

    public static BigDecimal average(BigDecimal value, long count) {
        return count <= 0
                ? BigDecimal.ZERO
                : value.divide(BigDecimal.valueOf(count), 2, RoundingMode.HALF_UP);
    }

    public static BigDecimal round(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }
}
