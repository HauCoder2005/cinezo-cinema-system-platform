package CinemaBooking.Group2.repositories;

import java.util.List;
import java.util.Optional;

public interface Icrud<T> {
    List<T> getAll(int limit, int offset);

    /**
     * Tìm theo ID.
     * Trả về Optional.empty() nếu không tìm thấy hoặc ID không hợp lệ.
     */
    Optional<T> findById(int id);

    List<T> search(String key, int limit, int offset);
    int create(T item);
    int update(T item);
    int delete(int id);
}
