package in.aman.jgate.management.dto.responseDto;


import lombok.AllArgsConstructor;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.Map;

@Getter
@AllArgsConstructor
public class ErrorResponse {

    //status, message, errors, timstamp
    private int status;
    private String message;
    private Map<String, String> errors;
    private LocalDateTime timeStamp;
}
