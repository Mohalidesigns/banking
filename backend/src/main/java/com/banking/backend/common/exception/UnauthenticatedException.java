package com.banking.backend.common.exception;

/** 401: the presented credential (e.g. refresh token) is missing, expired, revoked or reused. */
public class UnauthenticatedException extends RuntimeException {
    public UnauthenticatedException(String message) {
        super(message);
    }
}
