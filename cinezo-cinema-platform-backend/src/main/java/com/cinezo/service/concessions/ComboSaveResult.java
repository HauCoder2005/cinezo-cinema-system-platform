package com.cinezo.service.concessions;

import com.cinezo.models.Combo;
import com.cinezo.models.Enum.ResponseStatus;

public class ComboSaveResult {
	private ResponseStatus status;
	private String message;
	private Combo combo;
	public ComboSaveResult(ResponseStatus status, String message, Combo combo) {
		super();
		this.status = status;
		this.message = message;
		this.combo = combo;
	}
	public ResponseStatus getStatus() {
		return status;
	}
	public void setStatus(ResponseStatus status) {
		this.status = status;
	}
	public String getMessage() {
		return message;
	}
	public void setMessage(String message) {
		this.message = message;
	}
	public Combo getCombo() {
		return combo;
	}
	public void setCombo(Combo combo) {
		this.combo = combo;
	}
	public ComboSaveResult() {
		
	}
}
