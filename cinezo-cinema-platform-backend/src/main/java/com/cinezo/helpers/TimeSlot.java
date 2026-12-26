package com.cinezo.helpers;

import java.time.LocalTime;

public enum TimeSlot {
    MORNING,
    AFTERNOON,
    EVENING,
    LATE;

    public static TimeSlot of(LocalTime time) {
        int hour = time.getHour();
        return hour < 12 ? MORNING : hour < 18 ? AFTERNOON : hour < 22 ? EVENING : LATE;
    }
}
