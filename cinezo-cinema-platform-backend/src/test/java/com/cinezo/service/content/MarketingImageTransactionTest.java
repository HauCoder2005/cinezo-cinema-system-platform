package com.cinezo.service.content;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.cinezo.models.Post;
import com.cinezo.repositories.content.PostRepository;

class MarketingImageTransactionTest {
    @Test
    void deletePost_keepsCoverUntilDatabaseCommit() throws Exception {
        Path folder = Path.of(System.getProperty("user.dir"), "uploads/posts");
        Files.createDirectories(folder);
        Path cover = folder.resolve(UUID.randomUUID() + ".png");
        Files.write(cover, new byte[] {1});

        Post post = new Post();
        post.setCoverUrl("/uploads/posts/" + cover.getFileName());
        PostRepository repository = mock(PostRepository.class);
        when(repository.findById(7)).thenReturn(Optional.of(post));
        when(repository.delete(7)).thenReturn(1);

        TransactionSynchronizationManager.initSynchronization();
        try {
            new MarketingService(repository).deletePost(7);
            assertTrue(Files.exists(cover));
            List.copyOf(TransactionSynchronizationManager.getSynchronizations())
                    .forEach(synchronization -> synchronization.afterCommit());
            assertFalse(Files.exists(cover));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
            Files.deleteIfExists(cover);
        }
    }
}
