package com.cinezo.repositories.pricing;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.stereotype.Repository;

import com.cinezo.mappers.VoucherMapper;
import com.cinezo.models.Voucher;
import com.cinezo.ultis.StringValue;

@Repository
public class VoucherRepository {

	private static final Logger logger = LoggerFactory.getLogger(VoucherRepository.class);

	private final JdbcTemplate db;

	public VoucherRepository(JdbcTemplate db) {
		this.db = db;
	}

		public List<Voucher> getAll() {
		try {
			List<Voucher> item = db.query("select * from " + StringValue.tbl_voucher, new VoucherMapper());
			return item;
		} catch (Exception e) {
			logger.error("Lỗi khi truy vấn tất cả voucher: {}", e.getMessage());
		}
		return null;
	}

    public List<Voucher> getAll(int limit, int offset) {
        return db.query("SELECT * FROM voucher ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
                new VoucherMapper(), limit, offset);
    }

    public List<Voucher> findPage(String search, int limit, int offset) {
        return db.query("""
                SELECT * FROM voucher WHERE lower(code) LIKE ? OR lower(COALESCE(description, '')) LIKE ?
                ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?
                """, new VoucherMapper(), search, search, limit, offset);
    }

    public long count(String search) {
        return db.queryForObject("""
                SELECT COUNT(*) FROM voucher WHERE lower(code) LIKE ? OR lower(COALESCE(description, '')) LIKE ?
                """, Long.class, search, search);
    }

    public Optional<Voucher> findByIdForUpdate(int id) {
        return db.query("SELECT * FROM voucher WHERE id = ? FOR UPDATE", new VoucherMapper(), id)
                .stream().findFirst();
    }

    /** Serialize administrative writes for the same case-insensitive code without a schema change. */
    public void lockCode(String normalizedCode) {
        db.query("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", rs -> {}, normalizedCode);
    }

    public boolean codeExists(String code, int excludingId) {
        return db.queryForObject("SELECT COUNT(*) FROM voucher WHERE lower(code) = lower(?) AND id <> ?",
                Integer.class, code, excludingId) > 0;
    }

    public Voucher insertManaged(Voucher item) {
        int id = db.queryForObject("""
                INSERT INTO voucher(code, description, discount_type, discount_value, min_order_amount,
                    start_at, end_at, usage_limit, used_count)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0) RETURNING id
                """, Integer.class, item.getCode(), item.getDescription(), item.getDiscountType().name(),
                item.getDiscountValue(), item.getMinOrderAmount(), item.getStartAt(), item.getEndAt(), item.getUsageLimit());
        return findById(id).orElseThrow();
    }

    public void updateManaged(int id, Voucher item) {
        db.update("""
                UPDATE voucher SET code = ?, description = ?, discount_type = ?, discount_value = ?,
                    min_order_amount = ?, start_at = ?, end_at = ?, usage_limit = ? WHERE id = ?
                """, item.getCode(), item.getDescription(), item.getDiscountType().name(), item.getDiscountValue(),
                item.getMinOrderAmount(), item.getStartAt(), item.getEndAt(), item.getUsageLimit(), id);
    }

    public boolean hasBookings(int id) {
        return db.queryForObject("SELECT COUNT(*) FROM booking WHERE voucher_id = ?", Long.class, id) > 0;
    }

    public void deleteManaged(int id) { db.update("DELETE FROM voucher WHERE id = ?", id); }
    public Optional<Voucher> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private Voucher findByIdValue(int id) {
		try {
			List<Voucher> list = db.query("select * from " + StringValue.tbl_voucher + " where id=?", new VoucherMapper(), new Object[] { id });
			if (list != null && !list.isEmpty()) {
				return list.get(0);
			}
		} catch (Exception e) {
			logger.error("Lỗi khi tìm voucher theo id {}: {}", id, e.getMessage());
		}
		return null;
	}

	public Voucher findByCode(String code) {
		try {
			return db.queryForObject("select * from " + StringValue.tbl_voucher + " where lower(code)=lower(?)",
					new VoucherMapper(), code);
		} catch (EmptyResultDataAccessException e) {
			return null;
		}
	}

		public List<Voucher> search(String key) {
		return null;
	}

    public List<Voucher> search(String key, int limit, int offset) {
        return search(key);
    }

	public int create(Voucher item) {
		try {
			int rs = db.update("insert into " + StringValue.tbl_voucher + " (code ,description,discount_type,discount_value,"
					+ "min_order_amount,start_at,end_at,usage_limit,used_count,created_at) "
					+ "values(?,?,?,?,?,?,?,?,?,?)", new Object[] { item.getCode(), item.getDescription(),
							item.getDiscountType().name(), item.getDiscountValue(), item.getMinOrderAmount(),
							item.getStartAt() != null ? Timestamp.valueOf(item.getStartAt()) : null,
							item.getEndAt() != null ? Timestamp.valueOf(item.getEndAt()) : null,
							item.getUsageLimit(), item.getUsedCount(),
							item.getCreatedAt() != null ? Timestamp.valueOf(item.getCreatedAt()) : null });
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi tạo voucher: {}", e.getMessage());
		}
		return 0;
	}

	public int delete(int id) {
		try {
			int rs = db.update("delete from " + StringValue.tbl_voucher + " where id=?", new Object[] { id });
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi xóa voucher: {}", e.getMessage());
		}
		return 0;
	}

	/**
	 * Không nuốt lỗi: được gọi trong transaction xác nhận thanh toán, lỗi phải rollback cả chuyển trạng thái.
	 */
	public void incrementUsageCount(int id) {
		String sql = "UPDATE " + StringValue.tbl_voucher + " SET used_count = used_count + 1 WHERE id = ?";
		db.update(sql, id);
	}

}
