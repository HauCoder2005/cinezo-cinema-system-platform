package com.cinezo.models;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import com.cinezo.models.Enum.DiscountType;

public class Voucher {
	private int id;
    private String code;
    private String description;
    private DiscountType discountType; // PERCENT or AMOUNT
    private BigDecimal discountValue;
    private BigDecimal minOrderAmount;
    private LocalDateTime startAt;
    private LocalDateTime endAt;
    private int usageLimit;
    private int usedCount;
    private LocalDateTime createdAt;
	
    
	public int getId() {
		return id;
	}
	public void setId(int id) {
		this.id = id;
	}
	public String getCode() {
		return code;
	}
	public void setCode(String code) {
		this.code = code;
	}
	public String getDescription() {
		return description;
	}
	public void setDescription(String description) {
		this.description = description;
	}
	public DiscountType getDiscountType() {
		return discountType;
	}
	public void setDiscountType(DiscountType discountType) {
		this.discountType = discountType;
	}
	public BigDecimal getDiscountValue() {
		return discountValue;
	}
	public void setDiscountValue(BigDecimal discountValue) {
		this.discountValue = discountValue;
	}
	public BigDecimal getMinOrderAmount() {
		return minOrderAmount;
	}
	public void setMinOrderAmount(BigDecimal minOrderAmount) {
		this.minOrderAmount = minOrderAmount;
	}
	public LocalDateTime getStartAt() {
		return startAt;
	}
	public void setStartAt(LocalDateTime startAt) {
		this.startAt = startAt;
	}
	public LocalDateTime getEndAt() {
		return endAt;
	}
	public void setEndAt(LocalDateTime endAt) {
		this.endAt = endAt;
	}
	public int getUsageLimit() {
		return usageLimit;
	}
	public void setUsageLimit(int usageLimit) {
		this.usageLimit = usageLimit;
	}
	public int getUsedCount() {
		return usedCount;
	}
	public void setUsedCount(int usedCount) {
		this.usedCount = usedCount;
	}
	public LocalDateTime getCreatedAt() {
		return createdAt;
	}
	public void setCreatedAt(LocalDateTime createdAt) {
		this.createdAt = createdAt;
	}
	
	/**
	 * @param id
	 * @param code
	 * @param description
	 * @param discountType
	 * @param discountValue
	 * @param minOrderAmount
	 * @param startAt
	 * @param endAt
	 * @param usageLimit
	 * @param usedCount
	 * @param createdAt
	 */
	public Voucher(int id, String code, String description, DiscountType discountType, BigDecimal discountValue,
			BigDecimal minOrderAmount, LocalDateTime startAt, LocalDateTime endAt, int usageLimit, int usedCount,
			LocalDateTime createdAt) {
		super();
		this.id = id;
		this.code = code;
		this.description = description;
		this.discountType = discountType;
		this.discountValue = discountValue;
		this.minOrderAmount = minOrderAmount;
		this.startAt = startAt;
		this.endAt = endAt;
		this.usageLimit = usageLimit;
		this.usedCount = usedCount;
		this.createdAt = createdAt;
	}
	/**
	 * 
	 */
	public Voucher() {
		super();
	}
    
    
}
