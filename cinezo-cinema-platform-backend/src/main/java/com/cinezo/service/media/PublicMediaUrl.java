package com.cinezo.service.media;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class PublicMediaUrl {
    private final String prefix;

    public PublicMediaUrl(@Value("${app.upload.public-prefix:/media}") String prefix) {
        String path = prefix == null || prefix.isBlank() ? "/media" : prefix.trim();
        String normalized = (path.startsWith("/") ? path : "/" + path).replaceAll("/+$", "");
        this.prefix = normalized.isEmpty() ? "/media" : normalized;
    }

    public String resolve(String value) {
        if (value == null || value.isBlank()) return null;
        String path = value.trim().replace('\\', '/');
        if (path.startsWith("http://") || path.startsWith("https://")) return path;
        if (path.startsWith(prefix + "/")) return path;
        if (path.startsWith(prefix.substring(1) + "/")) return "/" + path;
        return prefix + "/" + path.replaceFirst("^/+", "");
    }
}
