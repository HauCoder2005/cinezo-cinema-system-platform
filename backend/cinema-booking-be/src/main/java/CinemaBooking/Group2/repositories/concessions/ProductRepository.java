package CinemaBooking.Group2.repositories.concessions;

import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.models.Product;
import CinemaBooking.Group2.repositories.Icrud;
import CinemaBooking.Group2.ultis.StringValue;

@Repository
public class ProductRepository implements Icrud<Product> {

    private final JdbcTemplate db;

    public ProductRepository(JdbcTemplate db) {
        this.db = db;
    }

        public List<Product> getAll() {
        String sql =
            "SELECT id, name, description, price, image_url, stock, is_active, created_at " +
            "FROM " + StringValue.tbl_product + " " +
            "ORDER BY created_at DESC, id DESC";

        return db.query(sql, (rs, rowNum) -> mapProduct(rs));
    }

        @Override
    public List<Product> getAll(int page, int size) {
        if (page < 1) page = 1;
        if (size < 1) size = 10;

        int offset = (page - 1) * size;
        String sql =
            "SELECT id, name, description, price, image_url, stock, is_active, created_at " +
            "FROM " + StringValue.tbl_product + " " +
            "ORDER BY created_at DESC, id DESC " +
            "LIMIT ? OFFSET ?";

        return db.query(sql, (rs, rowNum) -> mapProduct(rs), size, offset);
    }

    public List<Product> getAllActive() {
        String sql =
            "SELECT id, name, description, price, image_url, stock, is_active, created_at " +
            "FROM " + StringValue.tbl_product + " " +
            "WHERE is_active = 1 " +
            "ORDER BY created_at DESC, id DESC";

        return db.query(sql, (rs, rowNum) -> mapProduct(rs));
    }

    public long countActive() {
        String sql = "SELECT COUNT(*) AS total FROM " + StringValue.tbl_product + " WHERE is_active = 1";
        Long total = db.queryForObject(sql, Long.class);
        return total != null ? total : 0L;
    }
    @Override
    public Optional<Product> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private Product findByIdValue(int id) {
        String sql =
            "SELECT id, name, description, price, image_url, stock, is_active, created_at " +
            "FROM " + StringValue.tbl_product + " " +
            "WHERE id = ?";

        try {
            return db.queryForObject(sql, (rs, rowNum) -> mapProduct(rs), id);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    @Override
    public int create(Product product) {
        String sql =
            "INSERT INTO " + StringValue.tbl_product + " " +
            "(name, description, price, image_url, stock, is_active, created_at) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?)";

        return db.update(
            sql,
            product.getName(),
            product.getDescription(),
            product.getPrice(),
            product.getImageUrl(),
            product.getStock(),
            product.getIsActive(),
            toTimestamp(product.getCreatedAt())
        );
    }

    public int createReturningId(Product product) {
        String sql =
            "INSERT INTO " + StringValue.tbl_product + " " +
            "(name, description, price, image_url, stock, is_active, created_at) " +
            "VALUES (?, ?, ?, ?, ?, ?, ?)";

        KeyHolder keyHolder = new GeneratedKeyHolder();
        int affectedRows = db.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, product.getName());
            ps.setString(2, product.getDescription());
            ps.setBigDecimal(3, product.getPrice());
            ps.setString(4, product.getImageUrl());
            ps.setInt(5, product.getStock());
            ps.setInt(6, product.getIsActive());
            ps.setTimestamp(7, toTimestamp(product.getCreatedAt()));
            return ps;
        }, keyHolder);

        if (affectedRows == 0) {
            return 0;
        }

        Number key = keyHolder.getKey();
        return key != null ? key.intValue() : 0;
    }

    @Override
    public int update(Product product) {
        boolean hasImage = product.getImageUrl() != null && !product.getImageUrl().isBlank();

        String sql =
            "UPDATE " + StringValue.tbl_product + " " +
            "SET name = ?, description = ?, price = ?, " +
            (hasImage ? "image_url = ?, " : "") +
            "stock = ?, is_active = ? " +
            "WHERE id = ?";

        List<Object> params = new ArrayList<>();
        params.add(product.getName());
        params.add(product.getDescription());
        params.add(product.getPrice());
        if (hasImage) {
            params.add(product.getImageUrl());
        }
        params.add(product.getStock());
        params.add(product.getIsActive());
        params.add(product.getId());

        return db.update(sql, params.toArray());
    }

    @Override
    public int delete(int id) {
        String sql = "DELETE FROM " + StringValue.tbl_product + " WHERE id = ?";
        return db.update(sql, id);
    }

    public int changeActive(int id, int active) {
        String sql = "UPDATE " + StringValue.tbl_product + " SET is_active = ? WHERE id = ?";
        return db.update(sql, active, id);
    }

        public List<Product> search(String key) {
        String sql =
            "SELECT id, name, description, price, image_url, stock, is_active, created_at " +
            "FROM " + StringValue.tbl_product + " " +
            "WHERE name LIKE CONCAT('%', ?, '%') " +
            "ORDER BY created_at DESC, id DESC";

        String searchKey = key == null ? "" : key.trim();
        return db.query(sql, (rs, rowNum) -> mapProduct(rs), searchKey);
    }

    @Override
    public List<Product> search(String key, int limit, int offset) {
        return search(key);
    }

    private Product mapProduct(ResultSet rs) throws SQLException {
        Product product = new Product();
        product.setId(rs.getInt("id"));
        product.setName(rs.getString("name"));
        product.setDescription(rs.getString("description"));
        product.setPrice(rs.getBigDecimal("price"));
        product.setImageUrl(rs.getString("image_url"));
        product.setStock(rs.getInt("stock"));
        product.setIsActive(rs.getInt("is_active"));

        Timestamp createdAt = rs.getTimestamp("created_at");
        if (createdAt != null) {
            product.setCreatedAt(createdAt.toLocalDateTime());
        }

        return product;
    }

    private Timestamp toTimestamp(java.time.LocalDateTime value) {
        return value == null ? null : Timestamp.valueOf(value);
    }
}
