package com.flux.config;

// Trigger build: 2026-03-12 23:56

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.messaging.FirebaseMessaging;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.lang.Nullable;

import java.io.FileInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;



@Configuration
@Slf4j
public class FirebaseConfig {

    @Value("${firebase.credentials-path:}")
    private String firebaseCredentialsPath;

    @Value("${firebase.required:true}")
    private boolean firebaseRequired;

    @Bean
    @Nullable
    public FirebaseAuth firebaseAuth() throws IOException {
        if (FirebaseApp.getApps().isEmpty()) {
            GoogleCredentials credentials = resolveCredentials();
            if (credentials == null) {
                log.warn("Firebase credentials not configured and firebase.required=false; Firebase Auth and FCM are disabled for this instance.");
                return null;
            }

            FirebaseOptions options = FirebaseOptions.builder()
                    .setCredentials(credentials)
                    .build();

            FirebaseApp.initializeApp(options);
            log.info("Firebase initialized successfully");
        }

        return FirebaseAuth.getInstance();
    }

    @Bean
    @Nullable
    public FirebaseMessaging firebaseMessaging(@Nullable FirebaseAuth firebaseAuth) {
        if (firebaseAuth == null) {
            return null;
        }
        return FirebaseMessaging.getInstance();
    }

    private GoogleCredentials resolveCredentials() throws IOException {
        if (firebaseCredentialsPath != null && !firebaseCredentialsPath.isBlank()) {
            Path path = Path.of(firebaseCredentialsPath);
            if (Files.isRegularFile(path) && Files.size(path) > 0) {
                try (FileInputStream stream = new FileInputStream(path.toFile())) {
                    return GoogleCredentials.fromStream(stream);
                }
            }
            if (!firebaseRequired) {
                log.warn("Firebase credentials file '{}' was not found or is empty.", firebaseCredentialsPath);
                return null;
            }
            throw new IOException("Firebase credentials file not found or empty: " + firebaseCredentialsPath);
        }

        try {
            return GoogleCredentials.getApplicationDefault();
        } catch (IOException ex) {
            if (!firebaseRequired) {
                log.warn("Application default Firebase credentials not available: {}", ex.getMessage());
                return null;
            }
            throw ex;
        }
    }
}
