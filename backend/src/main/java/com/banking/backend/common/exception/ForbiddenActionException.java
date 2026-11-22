package com.banking.backend.common.exception;

public class ForbiddenActionException extends RuntimeException {
    private final String action;
    private final String role;

    public ForbiddenActionException(String action, String role, String message) {
        super(message);
        this.action = action;
        this.role = role;
    }

    public String getAction() {
        return action;
    }

    public String getRole() {
        return role;
    }
}
