package com.cinezo.service.content.exceptions;

public class PostNotFoundException extends RuntimeException {

    public PostNotFoundException(int id) {
        super("Không tìm thấy bài viết có ID: " + id);
    }

    public PostNotFoundException(String slug) {
        super("Không tìm thấy bài viết có slug: " + slug);
    }
}
