package CinemaBooking.Group2.repositories;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import CinemaBooking.Group2.mappers.AuditLogMapper;
import CinemaBooking.Group2.models.AuditLog;

@Repository
public class AuditLogRepository implements Icrud<AuditLog> {

	private static final Logger logger = LoggerFactory.getLogger(AuditLogRepository.class);

	private final JdbcTemplate db;

	public AuditLogRepository(JdbcTemplate db) {
		this.db = db;
	}

		public List<AuditLog> getAll() {
		List<AuditLog> item = new ArrayList<>();
		try {
			item = db.query("select * from `audit_log`", new AuditLogMapper());
		} catch (Exception e) {
			logger.error("Lỗi khi truy vấn tất cả audit log: {}", e.getMessage());
		}
		return item;
	}

    @Override
    public List<AuditLog> getAll(int limit, int offset) {
        return getAll();
    }
    @Override
    public Optional<AuditLog> findById(int id) {
        return Optional.ofNullable(findByIdValue(id));
    }

    private AuditLog findByIdValue(int id) {
		AuditLog item = new AuditLog();
		try {
			List<AuditLog> list = db.query("select * from `audit_log` where id=?",
					new AuditLogMapper(), new Object[] { id });
			if (list != null && !list.isEmpty()) {
				item = list.get(0);
			}
		} catch (Exception e) {
			logger.error("Lỗi khi tìm audit log theo id {}: {}", id, e.getMessage());
		}
		return item;
	}

		public List<AuditLog> search(String key) {
		List<AuditLog> list = new ArrayList<>();
		try {
			list = db.query("select * from `audit_log` where name", new AuditLogMapper());
		} catch (Exception e) {
			logger.error("Lỗi khi tìm kiếm audit log: {}", e.getMessage());
		}
		return list;
	}

    @Override
    public List<AuditLog> search(String key, int limit, int offset) {
        return search(key);
    }

	@Override
	public int create(AuditLog item) {
		try {
			int rs = db.update("insert into `audit_log`"
					+ "(user_id,action,resource_id,resouce_type,details,ip_address,user_agent,created_at) values("
					+ "?,?,?,?,?,?,?,?)", new Object[] { item.getUserId(), item.getAction(), item.getResourceId(),
							item.getResourceType(), item.getDetails(), item.getIpAddress(), item.getUserAgent(),
							item.getCreatedAt() });
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi tạo audit log: {}", e.getMessage());
		}
		return 0;
	}

	@Override
	public int update(AuditLog item) {
		return 0;
	}

	@Override
	public int delete(int id) {
		try {
			int rs = db.update("delete from `audit_log` where id=?", new Object[] { id });
			return rs;
		} catch (Exception e) {
			logger.error("Lỗi khi xóa audit log: {}", e.getMessage());
		}
		return 0;
	}
}
