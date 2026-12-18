package com.peoplesleader.exception;

/** Thrown when the username or password is wrong. Turns into HTTP 401. */
public class UnauthorizedException extends RuntimeException {
    public UnauthorizedException(String message) {
        super(message);
    }
}
