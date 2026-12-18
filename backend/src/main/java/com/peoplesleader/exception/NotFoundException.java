package com.peoplesleader.exception;

/** Thrown when a player or save does not exist. Turns into HTTP 404. */
public class NotFoundException extends RuntimeException {
    public NotFoundException(String message) {
        super(message);
    }
}
