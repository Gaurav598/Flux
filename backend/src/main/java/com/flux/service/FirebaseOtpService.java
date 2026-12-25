package com.flux.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.SessionCookieOptions;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.ResponseEntity;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@Slf4j
public class FirebaseOtpService {

    private static final String GOOGLE_SECURE_TOKEN_CERTS_URL =
            "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
    private static final Pattern MAX_AGE_PATTERN = Pattern.compile("max-age=(\\d+)");
    private static final long CLOCK_SKEW_SECONDS = 30L;

    private final FirebaseAuth firebaseAuth;
    private final RestTemplateBuilder restTemplateBuilder;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private volatile CachedCerts cachedGoogleCerts;

    @Autowired
    public FirebaseOtpService(@Nullable FirebaseAuth firebaseAuth, RestTemplateBuilder restTemplateBuilder) {
        this.firebaseAuth = firebaseAuth;
        this.restTemplateBuilder = restTemplateBuilder;
    }

    @Value("${firebase.api-key}")
    private String firebaseApiKey;

    @Value("${firebase.project-id:}")
    private String firebaseProjectId;

    @Value("${firebase.required:true}")
    private boolean firebaseRequired;

    @Value("${firebase.session-ttl-seconds:300}")
    private long sessionTtlSeconds;

    private RestTemplate restTemplate;

    private final Map<String, OtpSession> pendingSessions = new ConcurrentHashMap<>();
    private final Map<String, AttemptWindow> sendAttempts = new ConcurrentHashMap<>();

    @Value("${firebase.max-send-attempts:5}")
    private int maxSendAttempts;

    @Value("${firebase.send-window-seconds:900}")
    private long sendWindowSeconds;

    @Value("${firebase.max-verify-attempts:5}")
    private int maxVerifyAttempts;

    private RestTemplate restTemplate() {
        if (restTemplate == null) {
            restTemplate = restTemplateBuilder.build();
        }
        return restTemplate;
    }

    public String initiatePhoneSignIn(String phoneNumber, String recaptchaToken) {
        try {
            if (recaptchaToken == null || recaptchaToken.isBlank()) {
                throw new IllegalArgumentException("recaptchaToken is required");
            }

            enforceSendRateLimit(phoneNumber);

            log.info("Initiating phone sign-in for {}", maskPhone(phoneNumber));

            Map<String, String> payload = Map.of(
                    "phoneNumber", phoneNumber,
                    "recaptchaToken", recaptchaToken
            );

            ResponseEntity<Map> response = restTemplate().postForEntity(
                    "https://identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=" + firebaseApiKey,
                    payload,
                    Map.class
            );

            Map body = response.getBody();
            String sessionInfo = body != null ? (String) body.get("sessionInfo") : null;

            if (sessionInfo == null) {
                throw new IllegalStateException("Failed to obtain sessionInfo from Firebase");
            }

            String sessionInfoId = UUID.randomUUID().toString();
            pendingSessions.put(sessionInfoId, new OtpSession(
                    sessionInfo, Instant.now().plusSeconds(sessionTtlSeconds), new AtomicInteger()));

            return sessionInfoId;
        } catch (Exception e) {
            log.error("Failed to initiate phone sign-in: {}", e.getMessage());
            throw new RuntimeException("Failed to initiate phone sign-in: " + e.getMessage());
        }
    }

    public String verifyOtpSession(String sessionInfoId, String otpCode) {
        if (sessionInfoId == null || sessionInfoId.isBlank()) {
            throw new IllegalArgumentException("sessionInfoId is required");
        }
        if (otpCode == null || otpCode.length() != 6) {
            throw new IllegalArgumentException("OTP must be a 6-digit value");
        }

        OtpSession session = pendingSessions.get(sessionInfoId);
        if (session == null || Instant.now().isAfter(session.expiresAt())) {
            pendingSessions.remove(sessionInfoId);
            throw new IllegalStateException("OTP session expired or invalid");
        }
        if (session.attempts().incrementAndGet() > maxVerifyAttempts) {
            pendingSessions.remove(sessionInfoId);
            throw new IllegalStateException("Too many OTP verification attempts");
        }

        try {
            Map<String, String> payload = Map.of(
                    "sessionInfo", session.sessionInfo(),
                    "code", otpCode
            );

            ResponseEntity<Map> response = restTemplate().postForEntity(
                    "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPhoneNumber?key=" + firebaseApiKey,
                    payload,
                    Map.class
            );

            Map body = response.getBody();
            String idToken = body != null ? (String) body.get("idToken") : null;

            if (idToken == null) {
                throw new IllegalStateException("Firebase did not return an ID token");
            }

            String verifiedPhone = verifyIdToken(idToken);
            pendingSessions.remove(sessionInfoId);
            return verifiedPhone;
        } catch (Exception e) {
            log.error("Failed to verify OTP session: {}", e.getMessage());
            throw new RuntimeException("Failed to verify OTP");
        }
    }

    public String verifyIdToken(String idToken) {
        return verifyIdToken(idToken, null);
    }

    public String verifyIdToken(String idToken, String phoneNumber) {
        if (firebaseAuth == null) {
            if (!firebaseRequired && firebaseProjectId != null && !firebaseProjectId.isBlank()) {
                return verifyIdTokenWithGooglePublicCerts(idToken, phoneNumber, firebaseProjectId.trim());
            }
            throw new IllegalStateException(
                    "Firebase is not configured. Add firebase-service-account.json (or set FIREBASE_PROJECT_ID in dev) and restart the backend.");
        }
        try {
            var decodedToken = firebaseAuth.verifyIdToken(idToken);
            String uid = decodedToken.getUid();

            String verifiedPhone = (String) decodedToken.getClaims().get("phone_number");
            if (verifiedPhone == null || verifiedPhone.isBlank()) {
                verifiedPhone = firebaseAuth.getUser(uid).getPhoneNumber();
            }
            if (verifiedPhone == null || verifiedPhone.isBlank()) {
                throw new IllegalStateException("Phone number not found in token or claims");
            }
            if (phoneNumber != null && !phoneNumber.isBlank() && !verifiedPhone.equals(phoneNumber)) {
                throw new IllegalArgumentException("Phone number does not match the verified Firebase identity");
            }
            log.info("Firebase token verified for {}", maskPhone(verifiedPhone));
            return verifiedPhone;
        } catch (FirebaseAuthException e) {
            log.error("Failed to verify Firebase token: {}", e.getMessage());
            throw new RuntimeException("Invalid Firebase token: " + e.getMessage());
        }
    }

    /**
     * Verifies a real Firebase RS256 ID token against Google's published X.509 certificates.
     * Only reachable when firebase.required=false (dev profile) and FIREBASE_PROJECT_ID is explicitly set.
     */
    private String verifyIdTokenWithGooglePublicCerts(String idToken, String expectedPhone, String projectId) {
        try {
            if (idToken == null || idToken.isBlank()) {
                throw new IllegalArgumentException("Firebase ID token is required");
            }
            String[] parts = idToken.split("\\.");
            if (parts.length != 3) {
                throw new IllegalArgumentException("Malformed Firebase ID token");
            }

            Base64.Decoder urlDecoder = Base64.getUrlDecoder();
            JsonNode header = objectMapper.readTree(urlDecoder.decode(parts[0]));
            JsonNode claims = objectMapper.readTree(urlDecoder.decode(parts[1]));
            byte[] signatureBytes = urlDecoder.decode(parts[2]);

            String alg = header.path("alg").asText("");
            String kid = header.path("kid").asText("");
            if (!"RS256".equals(alg) || kid.isBlank()) {
                throw new IllegalArgumentException("Unsupported Firebase token algorithm or missing key id");
            }

            X509Certificate cert = resolveGoogleCert(kid, false);
            if (cert == null) {
                cert = resolveGoogleCert(kid, true);
            }
            if (cert == null) {
                throw new IllegalArgumentException("Signing certificate not found for Firebase token");
            }

            Signature verifier = Signature.getInstance("SHA256withRSA");
            verifier.initVerify(cert.getPublicKey());
            verifier.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
            if (!verifier.verify(signatureBytes)) {
                throw new IllegalArgumentException("Invalid Firebase token signature");
            }

            String expectedIssuer = "https://securetoken.google.com/" + projectId;
            String issuer = claims.path("iss").asText("");
            String audience = claims.path("aud").asText("");
            String subject = claims.path("sub").asText("");
            long exp = claims.path("exp").asLong(0L);
            long iat = claims.path("iat").asLong(0L);
            long now = Instant.now().getEpochSecond();

            if (!expectedIssuer.equals(issuer)) {
                throw new IllegalArgumentException("Invalid Firebase token issuer");
            }
            if (!projectId.equals(audience)) {
                throw new IllegalArgumentException("Invalid Firebase token audience");
            }
            if (subject.isBlank()) {
                throw new IllegalArgumentException("Firebase token subject is missing");
            }
            if (exp <= now - CLOCK_SKEW_SECONDS) {
                throw new IllegalArgumentException("Firebase token has expired");
            }
            if (iat > now + CLOCK_SKEW_SECONDS) {
                throw new IllegalArgumentException("Firebase token issued-at time is invalid");
            }

            String verifiedPhone = claims.path("phone_number").asText("");
            if (verifiedPhone.isBlank()) {
                throw new IllegalStateException("Phone number not found in Firebase token claims");
            }
            if (expectedPhone != null && !expectedPhone.isBlank() && !verifiedPhone.equals(expectedPhone)) {
                throw new IllegalArgumentException("Phone number does not match the verified Firebase identity");
            }

            log.info("Firebase token verified via Google public certs (dev mode) for {}", maskPhone(verifiedPhone));
            return verifiedPhone;
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            log.error("Failed to verify Firebase token via public certs: {}", e.getMessage());
            throw new RuntimeException("Invalid Firebase token: " + e.getMessage());
        }
    }

    private X509Certificate resolveGoogleCert(String kid, boolean forceRefresh) throws Exception {
        CachedCerts current = cachedGoogleCerts;
        if (!forceRefresh && current != null && Instant.now().isBefore(current.expiresAt())) {
            return current.certs().get(kid);
        }

        synchronized (this) {
            current = cachedGoogleCerts;
            if (!forceRefresh && current != null && Instant.now().isBefore(current.expiresAt())) {
                return current.certs().get(kid);
            }

            ResponseEntity<String> response = restTemplate().getForEntity(GOOGLE_SECURE_TOKEN_CERTS_URL, String.class);
            String body = response.getBody();
            if (body == null || body.isBlank()) {
                throw new IllegalStateException("Empty Google public certificate response");
            }

            JsonNode root = objectMapper.readTree(body);
            CertificateFactory cf = CertificateFactory.getInstance("X.509");
            Map<String, X509Certificate> parsed = new HashMap<>();
            Iterator<Map.Entry<String, JsonNode>> fields = root.fields();
            while (fields.hasNext()) {
                Map.Entry<String, JsonNode> entry = fields.next();
                byte[] pem = entry.getValue().asText().getBytes(StandardCharsets.US_ASCII);
                X509Certificate cert = (X509Certificate) cf.generateCertificate(new ByteArrayInputStream(pem));
                parsed.put(entry.getKey(), cert);
            }

            long ttlSeconds = 3600L;
            String cacheControl = response.getHeaders().getFirst("Cache-Control");
            if (cacheControl != null) {
                Matcher matcher = MAX_AGE_PATTERN.matcher(cacheControl);
                if (matcher.find()) {
                    ttlSeconds = Math.max(60L, Long.parseLong(matcher.group(1)));
                }
            }

            cachedGoogleCerts = new CachedCerts(Map.copyOf(parsed), Instant.now().plusSeconds(ttlSeconds));
            return parsed.get(kid);
        }
    }

    public String createSessionCookie(String idToken, long expiresIn) {
        if (firebaseAuth == null) {
            throw new IllegalStateException("Firebase is not configured. Add firebase-service-account.json and restart the backend.");
        }
        try {
            SessionCookieOptions options = SessionCookieOptions.builder().setExpiresIn(expiresIn).build();
            String sessionCookie = firebaseAuth.createSessionCookie(idToken, options);
            log.info("Session cookie created successfully");
            return sessionCookie;
        } catch (FirebaseAuthException e) {
            log.error("Failed to create session cookie: {}", e.getMessage());
            throw new RuntimeException("Failed to create session cookie: " + e.getMessage());
        }
    }

    private void enforceSendRateLimit(String phoneNumber) {
        Instant now = Instant.now();
        AttemptWindow window = sendAttempts.compute(phoneNumber, (key, existing) -> {
            if (existing == null || now.isAfter(existing.startedAt().plusSeconds(sendWindowSeconds))) {
                return new AttemptWindow(now, new AtomicInteger(1));
            }
            existing.attempts().incrementAndGet();
            return existing;
        });
        if (window.attempts().get() > maxSendAttempts) {
            throw new IllegalStateException("Too many OTP requests. Please try again later.");
        }
    }

    private String maskPhone(String phoneNumber) {
        if (phoneNumber == null || phoneNumber.length() < 4) return "***";
        return "***" + phoneNumber.substring(phoneNumber.length() - 4);
    }

    private record OtpSession(String sessionInfo, Instant expiresAt, AtomicInteger attempts) { }
    private record AttemptWindow(Instant startedAt, AtomicInteger attempts) { }
    private record CachedCerts(Map<String, X509Certificate> certs, Instant expiresAt) { }
}
