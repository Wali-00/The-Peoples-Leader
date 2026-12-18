package com.peoplesleader.exception;

/** Thrown when something already exists (e.g. a taken username). Turns into HTTP 409. */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
