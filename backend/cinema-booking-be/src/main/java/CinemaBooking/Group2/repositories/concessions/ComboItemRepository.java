package CinemaBooking.Group2.repositories.concessions;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.models.ComboItem;
import CinemaBooking.Group2.repositories.Icrud;
import CinemaBooking.Group2.ultis.StringValue;

@Repository
public class ComboItemRepository implements Icrud<ComboItem> {

    private final JdbcTemplate db;

    public ComboItemRepository(JdbcTemplate db) {
        this.db = db;
    }

        public List<ComboItem> getAll() {
        String sql =
            "SELECT id, combo_id, product_id, quantity " +
            "FROM " + StringValue.tbl_comboItem + " " +
            "ORDER BY combo_id ASC, id ASC";

        return db.query(sql, (rs, rowNum) -> mapComboItem(rs));
    }

    @Override
    public List<ComboItem> getAll(int limit, int offset) {
        return getAll();
    }
    @Override
    public Optional<ComboItem> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private ComboItem findByIdValue(int id) {
        String sql =
            "SELECT id, combo_id, product_id, quantity " +
            "FROM " + StringValue.tbl_comboItem + " " +
            "WHERE id = ?";

        try {
            return db.queryForObject(sql, (rs, rowNum) -> mapComboItem(rs), id);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    public List<ComboItem> getByCombo(int comboId) {
        String sql =
            "SELECT id, combo_id, product_id, quantity " +
            "FROM " + StringValue.tbl_comboItem + " " +
            "WHERE combo_id = ? " +
            "ORDER BY id ASC";

        return db.query(sql, (rs, rowNum) -> mapComboItem(rs), comboId);
    }

    public List<String> findComboNamesByProductId(int productId) {
        String sql =
            "SELECT DISTINCT c.name " +
            "FROM " + StringValue.tbl_comboItem + " ci " +
            "JOIN " + StringValue.tbl_combo + " c ON c.id = ci.combo_id " +
            "WHERE ci.product_id = ? " +
            "ORDER BY c.created_at DESC, c.id DESC";

        return db.queryForList(sql, String.class, productId);
    }

    public int deleteByCombo(int idCombo) {
        String sql = "DELETE FROM " + StringValue.tbl_comboItem + " WHERE combo_id = ?";
        return db.update(sql, idCombo);
    }

    @Override
    public int create(ComboItem item) {
        ComboItem existing = findByComboAndProduct(item.getComboId(), item.getProductId());
        if (existing != null) {
            item.setId(existing.getId());
            return update(item);
        }

        String sql =
            "INSERT INTO " + StringValue.tbl_comboItem + " " +
            "(combo_id, product_id, quantity) VALUES (?, ?, ?)";

        return db.update(sql, item.getComboId(), item.getProductId(), item.getQuantity());
    }

    @Override
    public int update(ComboItem item) {
        String sql =
            "UPDATE " + StringValue.tbl_comboItem + " " +
            "SET product_id = ?, quantity = ? " +
            "WHERE id = ? AND combo_id = ?";

        return db.update(sql, item.getProductId(), item.getQuantity(), item.getId(), item.getComboId());
    }

    public int AddQuantity(ComboItem item, int quantity) {
        String sql = "UPDATE " + StringValue.tbl_comboItem + " SET quantity = ? WHERE id = ?";
        int total = quantity + item.getQuantity();
        return db.update(sql, total, item.getId());
    }

    @Override
    public int delete(int id) {
        String sql = "DELETE FROM " + StringValue.tbl_comboItem + " WHERE id = ?";
        return db.update(sql, id);
    }

        public List<ComboItem> search(String key) {
        return List.of();
    }

    @Override
    public List<ComboItem> search(String key, int limit, int offset) {
        return search(key);
    }

    public boolean check(ComboItem item) {
        return findByComboAndProduct(item.getComboId(), item.getProductId()) != null;
    }

    public boolean checkExist(int id) {
        return findByIdValue(id) != null;
    }

    private ComboItem findByComboAndProduct(int comboId, int productId) {
        String sql =
            "SELECT id, combo_id, product_id, quantity " +
            "FROM " + StringValue.tbl_comboItem + " " +
            "WHERE combo_id = ? AND product_id = ?";

        try {
            return db.queryForObject(sql, (rs, rowNum) -> mapComboItem(rs), comboId, productId);
        } catch (EmptyResultDataAccessException e) {
            return null;
        }
    }

    private ComboItem mapComboItem(ResultSet rs) throws SQLException {
        ComboItem item = new ComboItem();
        item.setId(rs.getInt("id"));
        item.setComboId(rs.getInt("combo_id"));
        item.setProductId(rs.getInt("product_id"));
        item.setQuantity(rs.getInt("quantity"));
        return item;
    }
}
