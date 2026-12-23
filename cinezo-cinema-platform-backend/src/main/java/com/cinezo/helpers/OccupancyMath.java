package com.cinezo.helpers;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class OccupancyMath {
    private OccupancyMath() {}

    public static BigDecimal rate(long sold, long capacity) {
        return capacity <= 0
                ? BigDecimal.ZERO
                : BigDecimal.valueOf(sold)
                        .divide(BigDecimal.valueOf(capacity), 4, RoundingMode.HALF_UP);
    }
}
