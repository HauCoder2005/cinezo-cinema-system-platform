package com.cinezo.service.content.exceptions;

public class DuplicatePostSlugException extends RuntimeException {

    public DuplicatePostSlugException(String slug) {
        super("Slug bài viết đã tồn tại: " + slug);
    }
}
