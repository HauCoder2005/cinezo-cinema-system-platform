package CinemaBooking.Group2.repositories.marketing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.mappers.VoucherMapper;
import CinemaBooking.Group2.models.Voucher;
import CinemaBooking.Group2.models.Enum.DiscountType;
import CinemaBooking.Group2.repositories.Icrud;
import CinemaBooking.Group2.ultis.StringValue;

@Repository
public class VoucherRepository implements Icrud<Voucher> {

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

    @Override
    public List<Voucher> getAll(int limit, int offset) {
        return getAll();
    }

	public List<Voucher> Paging(int page, int size) {
		List<Voucher> list = null;
		try {
			int value = (page - 1) * size;
			List<Voucher> item = db.query("select * from " + StringValue.tbl_voucher +
					" limit ? offset ?", new VoucherMapper(), new Object[] { size, value });
			return item;
		} catch (Exception e) {
			logger.error("Lỗi khi phân trang voucher: {}", e.getMessage());
		}
		return list;
	}
    @Override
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
			List<Voucher> items = db.query("select * from " + StringValue.tbl_voucher + " where code=?", new VoucherMapper(), new Object[] { code });
			if (items != null && !items.isEmpty()) {
				return items.get(0);
			}
		} catch (Exception e) {
			logger.error("Lỗi khi tìm voucher theo code {}: {}", code, e.getMessage());
		}
		return null;
	}

		public List<Voucher> search(String key) {
		return null;
	}

    @Override
    public List<Voucher> search(String key, int limit, int offset) {
        return search(key);
    }

	@Override
	public int create(Voucher item) {
		try {
			int rs = db.update("insert into " + StringValue.tbl_voucher + " (code ,description,discount_type,discount_value,"
					+ "min_order_amount,start_at,end_at,usage_limit,used_count,created_at) "
					+ "values(?,?,?,?,?,?,?,?,?,?)", new Object[] { item.getCode(), item.getDescription(),
							item.getDiscountType().name(), item.getDiscountValue(), item.getMinOrderAmount(),
							item.getStartAt(), item.getEndAt(), item.getUsageLimit(), item.getUsedCount(),
							item.getCreatedAt() });
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi tạo voucher: {}", e.getMessage());
		}
		return 0;
	}

	@Override
	public int update(Voucher item) {
		try {
			int rs = db.update("update " + StringValue.tbl_voucher + " set code=? ,description=?,discount_type=?,discount_value=?,"
					+ "min_order_amount=?,start_at=?,end_at=?,usage_limit=? where id=? ",
					new Object[] { item.getCode(), item.getDescription(),
							item.getDiscountType().name(), item.getDiscountValue(), item.getMinOrderAmount(),
							item.getStartAt(), item.getEndAt(), item.getUsageLimit(), item.getId() });
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi cập nhật voucher: {}", e.getMessage());
		}
		return 0;
	}

	@Override
	public int delete(int id) {
		try {
			int rs = db.update("delete from " + StringValue.tbl_voucher + " where id=?", new Object[] { id });
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi xóa voucher: {}", e.getMessage());
		}
		return 0;
	}

	public boolean checkAvailableVoucher(int id) {
		try {
			Voucher item = findByIdValue(id);
			LocalDate date = LocalDate.now();
			if (item != null) {
				if (!date.isBefore(item.getStartAt()) && !date.isAfter(item.getEndAt())) {
					if (item.getUsageLimit() > item.getUsedCount()) {
						return true;
					}
				}
			}
		} catch (Exception e) {
			logger.error("Lỗi khi kiểm tra tính khả dụng của voucher {}: {}", id, e.getMessage());
		}
		return false;
	}

	public void incrementUsageCount(int id) {
		try {
			String sql = "UPDATE " + StringValue.tbl_voucher + " SET used_count = used_count + 1 WHERE id = ?";
			db.update(sql, id);
		} catch (Exception e) {
			logger.error("Lỗi khi tăng số lần sử dụng voucher {}: {}", id, e.getMessage());
		}
	}

	public BigDecimal checkDiscount(int id, BigDecimal price) {
		BigDecimal rs = BigDecimal.valueOf(0);
		try {
			if (checkAvailableVoucher(id)) {
				Voucher item = findByIdValue(id);
				if (price.compareTo(item.getDiscountValue()) > 0) {
					if (item.getDiscountType() == DiscountType.AMOUNT) {
						rs = price.subtract(item.getDiscountValue());
						return rs;
					} else if (item.getDiscountType() == DiscountType.PERCENT) {
						rs = price.subtract(price.multiply(item.getDiscountValue()).divide(BigDecimal.valueOf(100)));
						return rs;
					}
				} else {
					return rs;
				}
			}
		} catch (Exception e) {
			logger.error("Lỗi khi tính giảm giá voucher {}: {}", id, e.getMessage());
		}
		return rs;
	}
}
