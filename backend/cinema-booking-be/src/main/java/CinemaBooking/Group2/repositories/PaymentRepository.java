package CinemaBooking.Group2.repositories;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.mappers.PaymentMapper;
import CinemaBooking.Group2.models.Payment;
import CinemaBooking.Group2.ultis.StringValue;

@Repository
public class PaymentRepository implements Icrud<Payment> {

	private static final Logger logger = LoggerFactory.getLogger(PaymentRepository.class);

	private final JdbcTemplate db;

	public PaymentRepository(JdbcTemplate db) {
		this.db = db;
	}

		public List<Payment> getAll() {
		try {
			List<Payment> item = new ArrayList<>();
			item = db.query("select * from " + StringValue.tbl_payment, new PaymentMapper());
			return item;
		} catch (Exception e) {
			logger.error("Lỗi khi truy vấn tất cả payment: {}", e.getMessage());
		}
		return null;
	}

    @Override
    public List<Payment> getAll(int limit, int offset) {
        return getAll();
    }
    @Override
    public Optional<Payment> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private Payment findByIdValue(int id) {
		try {
			List<Payment> list = db.query("select * from " + StringValue.tbl_payment + " where id=?",
					new PaymentMapper(), new Object[] { id });
			if (list != null && !list.isEmpty()) {
				return list.get(0);
			}
		} catch (Exception e) {
			logger.error("Lỗi khi tìm payment theo id {}: {}", id, e.getMessage());
		}
		return null;
	}

		public List<Payment> search(String key) {
		try {
			List<Payment> item = new ArrayList<>();
			item = db.query("select * from " + StringValue.tbl_payment + " where like ?", new PaymentMapper(), new Object[] { key });
			return item;
		} catch (Exception e) {
			logger.error("Lỗi khi tìm kiếm payment: {}", e.getMessage());
		}
		return null;
	}

    @Override
    public List<Payment> search(String key, int limit, int offset) {
        return search(key);
    }

	@Override
	public int create(Payment item) {
		return 0;
	}

	@Override
	public int update(Payment item) {
		return 0;
	}

	@Override
	public int delete(int id) {
		return 0;
	}

	public BigDecimal getRevenueByMonth(int month) {
		BigDecimal rs = new BigDecimal(0);
		try {
			List<Payment> list = db.query("select * from " + StringValue.tbl_payment + " where month(paid_at)=?",
					new PaymentMapper(), new Object[] { month });
			for (int i = 0; i < list.size(); i++) {
				rs = rs.add(list.get(i).getAmount());
			}
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi tính doanh thu theo tháng {}: {}", month, e.getMessage());
		}
		return BigDecimal.valueOf(0);
	}

	public BigDecimal getRevenueByDay(LocalDate date) {
		BigDecimal rs = new BigDecimal(0);
		try {
			List<Payment> list = db.query("select * from " + StringValue.tbl_payment + " where paid_at >= ? AND paid_at < ?",
					new PaymentMapper(), date.atStartOfDay(), date.plusDays(1).atStartOfDay());
			for (int i = 0; i < list.size(); i++) {
				rs = rs.add(list.get(i).getAmount());
			}
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi tính doanh thu theo ngày {}: {}", date, e.getMessage());
		}
		return BigDecimal.valueOf(0);
	}
}
