package com.cinezo.repositories.concessions;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.cinezo.models.ComboItem;
import com.cinezo.ultis.StringValue;

@Repository
public class ComboItemRepository {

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

    public List<ComboItem> getAll(int limit, int offset) {
        return getAll();
    }

    public List<ComboItem> getByCombo(int comboId) {
        String sql =
            "SELECT id, combo_id, product_id, quantity " +
            "FROM " + StringValue.tbl_comboItem + " " +
            "WHERE combo_id = ? " +
            "ORDER BY id ASC";

        return db.query(sql, (rs, rowNum) -> mapComboItem(rs), comboId);
    }

    /**
     * Tải item của nhiều combo trong một query, nhóm theo combo_id (tránh N+1 khi dựng danh sách combo).
     */
    public Map<Integer, List<ComboItem>> getByComboIds(Collection<Integer> comboIds) {
        Map<Integer, List<ComboItem>> grouped = new LinkedHashMap<>();
        if (comboIds == null || comboIds.isEmpty()) {
            return grouped;
        }

        String placeholders = String.join(",", Collections.nCopies(comboIds.size(), "?"));
        String sql =
            "SELECT id, combo_id, product_id, quantity " +
            "FROM " + StringValue.tbl_comboItem + " " +
            "WHERE combo_id IN (" + placeholders + ") " +
            "ORDER BY combo_id ASC, id ASC";

        db.query(sql, rs -> {
            ComboItem item = mapComboItem(rs);
            grouped.computeIfAbsent(item.getComboId(), key -> new java.util.ArrayList<>()).add(item);
        }, comboIds.toArray());
        return grouped;
    }

    public List<String> findComboNamesByProductId(int productId) {
        String sql =
            "SELECT c.name " +
            "FROM " + StringValue.tbl_comboItem + " ci " +
            "JOIN " + StringValue.tbl_combo + " c ON c.id = ci.combo_id " +
            "WHERE ci.product_id = ? " +
            "GROUP BY c.id, c.name, c.created_at " +
            "ORDER BY c.created_at DESC, c.id DESC";

        return db.queryForList(sql, String.class, productId);
    }

    public int deleteByCombo(int idCombo) {
        String sql = "DELETE FROM " + StringValue.tbl_comboItem + " WHERE combo_id = ?";
        return db.update(sql, idCombo);
    }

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

    public int update(ComboItem item) {
        String sql =
            "UPDATE " + StringValue.tbl_comboItem + " " +
            "SET product_id = ?, quantity = ? " +
            "WHERE id = ? AND combo_id = ?";

        return db.update(sql, item.getProductId(), item.getQuantity(), item.getId(), item.getComboId());
    }

        public List<ComboItem> search(String key) {
        return List.of();
    }

    public List<ComboItem> search(String key, int limit, int offset) {
        return search(key);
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
