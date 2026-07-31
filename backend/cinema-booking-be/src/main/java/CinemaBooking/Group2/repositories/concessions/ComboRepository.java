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

import CinemaBooking.Group2.models.Combo;
import CinemaBooking.Group2.repositories.Icrud;
import CinemaBooking.Group2.ultis.StringValue;

@Repository
public class ComboRepository implements Icrud<Combo> {

    private final JdbcTemplate db;

    public ComboRepository(JdbcTemplate db) {
        this.db = db;
    }

        public List<Combo> getAll() {
        return findAllActive();
    }

    @Override
    public List<Combo> getAll(int limit, int offset) {
        return getAll();
    }

    public List<Combo> findAllIncludingInactive() {
        String sql =
            "SELECT id, name, description, price, image_url, is_active, created_at " +
            "FROM " + StringValue.tbl_combo + " " +
            "ORDER BY created_at DESC, id DESC";

        return db.query(sql, (rs, rowNum) -> mapCombo(rs));
    }

    public List<Combo> findAllActive() {
        String sql =
            "SELECT id, name, description, price, image_url, is_active, created_at " +
            "FROM " + StringValue.tbl_combo + " " +
            "WHERE is_active = 1 " +
            "ORDER BY created_at DESC, id DESC";

        return db.query(sql, (rs, rowNum) -> mapCombo(rs));
    }

    public List<Combo> Paging(int page, int size) {
        if (page < 1) page = 1;
        if (size < 1) size = 10;

        int offset = (page - 1) * size;
        String sql =
            "SELECT id, name, description, price, image_url, is_active, created_at " +
            "FROM " + StringValue.tbl_combo + " " +
            "WHERE is_active = 1 " +
            "ORDER BY created_at DESC, id DESC " +
            "LIMIT ? OFFSET ?";

        return db.query(sql, (rs, rowNum) -> mapCombo(rs), size, offset);
    }

    public long countActive() {
        String sql = "SELECT COUNT(*) AS total FROM " + StringValue.tbl_combo + " WHERE is_active = 1";
        Long total = db.queryForObject(sql, Long.class);
        return total != null ? total : 0L;
    }

    public long countAll() {
        String sql = "SELECT COUNT(*) AS total FROM " + StringValue.tbl_combo;
        Long total = db.queryForObject(sql, Long.class);
        return total != null ? total : 0L;
    }
    @Override
    public Optional<Combo> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private Combo findByIdValue(int id) {
        String sql =
            "SELECT id, name, description, price, image_url, is_active, created_at " +
            "FROM " + StringValue.tbl_combo + " " +
            "WHERE id = ? AND is_active = 1";

        return findSingle(sql, id);
    }

    public Combo findByIdIncludingInactive(int id) {
        String sql =
            "SELECT id, name, description, price, image_url, is_active, created_at " +
            "FROM " + StringValue.tbl_combo + " " +
            "WHERE id = ?";

        return findSingle(sql, id);
    }

    @Override
    public int create(Combo item) {
        String sql =
            "INSERT INTO " + StringValue.tbl_combo + " " +
            "(name, description, price, image_url, is_active, created_at) " +
            "VALUES (?, ?, ?, ?, ?, ?)";

        KeyHolder keyHolder = new GeneratedKeyHolder();
        int affectedRows = db.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, item.getName());
            ps.setString(2, item.getDescription());
            ps.setBigDecimal(3, item.getPrice());
            ps.setString(4, item.getImageUrl());
            ps.setInt(5, item.getIsActive());
            ps.setTimestamp(6, toTimestamp(item.getCreatedAt()));
            return ps;
        }, keyHolder);

        if (affectedRows == 0) {
            return 0;
        }

        Number key = keyHolder.getKey();
        return key != null ? key.intValue() : 0;
    }

    @Override
    public int update(Combo item) {
        boolean hasImage = item.getImageUrl() != null && !item.getImageUrl().isBlank();

        String sql =
            "UPDATE " + StringValue.tbl_combo + " " +
            "SET name = ?, description = ?, price = ?, " +
            (hasImage ? "image_url = ?, " : "") +
            "is_active = ?, created_at = ? " +
            "WHERE id = ?";

        List<Object> params = new ArrayList<>();
        params.add(item.getName());
        params.add(item.getDescription());
        params.add(item.getPrice());

        if (hasImage) {
            params.add(item.getImageUrl());
        }

        params.add(item.getIsActive());
        params.add(toTimestamp(item.getCreatedAt()));
        params.add(item.getId());

        return db.update(sql, params.toArray());
    }

    public int updateComboPartial(Combo combo) {
        List<Object> params = new ArrayList<>();
        StringBuilder sql = new StringBuilder("UPDATE " + StringValue.tbl_combo + " SET ");

        if (combo.getName() != null && !combo.getName().trim().isEmpty()) {
            sql.append("name = ?, ");
            params.add(combo.getName().trim());
        }

        if (combo.getPrice() != null) {
            sql.append("price = ?, ");
            params.add(combo.getPrice());
        }

        if (combo.getImageUrl() != null && !combo.getImageUrl().trim().isEmpty()) {
            sql.append("image_url = ?, ");
            params.add(combo.getImageUrl().trim());
        }

        if (combo.getDescription() != null) {
            sql.append("description = ?, ");
            params.add(combo.getDescription());
        }

        if (params.isEmpty()) {
            return 0;
        }

        sql.setLength(sql.length() - 2);
        sql.append(" WHERE id = ?");
        params.add(combo.getId());

        return db.update(sql.toString(), params.toArray());
    }

    @Override
    public int delete(int id) {
        String sql = "DELETE FROM " + StringValue.tbl_combo + " WHERE id = ?";
        return db.update(sql, id);
    }

    public int ChangeActive(int id, int active) {
        String sql = "UPDATE " + StringValue.tbl_combo + " SET is_active = ? WHERE id = ?";
        return db.update(sql, active, id);
    }

    public int compareComboItem(int id, CinemaBooking.Group2.models.ComboItem item) {
        String sql =
            "SELECT id, quantity " +
            "FROM " + StringValue.tbl_comboItem + " " +
            "WHERE combo_id = ?";

        List<Integer> result = db.query(sql, (rs, rowNum) -> {
            int itemId = rs.getInt("id");
            int quantity = rs.getInt("quantity");

            if (item.getId() == itemId) {
                return item.getQuantity() == quantity ? 2 : 1;
            }
            return null;
        }, id);

        for (Integer code : result) {
            if (code != null) {
                return code;
            }
        }

        return 0;
    }

        public List<Combo> search(String key) {
        String sql =
            "SELECT id, name, description, price, image_url, is_active, created_at " +
            "FROM " + StringValue.tbl_combo + " " +
            "WHERE name LIKE CONCAT('%', ?, '%') " +
            "ORDER BY created_at DESC, id DESC";

        String searchKey = key == null ? "" : key.trim();
        return db.query(sql, (rs, rowNum) -> mapCombo(rs), searchKey);
    }

    @Override
    public List<Combo> search(String key, int limit, int offset) {
        return search(key);
    }

    private Combo findSingle(String sql, int id) {
        try {
            return db.queryForObject(sql, (rs, rowNum) -> mapCombo(rs), id);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    private Combo mapCombo(ResultSet rs) throws SQLException {
        Combo combo = new Combo();
        combo.setId(rs.getInt("id"));
        combo.setName(rs.getString("name"));
        combo.setDescription(rs.getString("description"));
        combo.setPrice(rs.getBigDecimal("price"));
        combo.setImageUrl(rs.getString("image_url"));
        combo.setIsActive(rs.getInt("is_active"));

        Timestamp createdAt = rs.getTimestamp("created_at");
        if (createdAt != null) {
            combo.setCreatedAt(createdAt.toLocalDateTime());
        }

        return combo;
    }

    private Timestamp toTimestamp(java.time.LocalDateTime value) {
        return value == null ? null : Timestamp.valueOf(value);
    }
}
