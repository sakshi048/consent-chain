package com.consentchain.aggregatorservice.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/aa/data")
public class FipDataController {
    // Raw account numbers bypass the request's account selection and bank review.
    @PostMapping({"/account", "/transactions", "/loans"})
    public ResponseEntity<String> directReadDisabled() {
        return ResponseEntity.status(403).body("Use the approved request delivery workflow");
    }
}
