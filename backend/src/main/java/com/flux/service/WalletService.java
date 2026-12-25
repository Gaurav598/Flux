package com.flux.service;

import com.flux.model.entity.Booking;
import com.flux.model.entity.Wallet;
import com.flux.model.entity.WalletTransaction;
import com.flux.repository.WalletRepository;
import com.flux.repository.WalletTransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class WalletService {

    public static final String OWNER_RIDER = "RIDER";
    public static final String OWNER_ADMIN = "ADMIN";
    public static final Long ADMIN_OWNER_ID = 0L;
    public static final String TYPE_CREDIT = "CREDIT";
    public static final String TYPE_WITHDRAWAL = "WITHDRAWAL";

    private final WalletRepository walletRepository;
    private final WalletTransactionRepository walletTransactionRepository;

    @Value("${app.commission.rate-percent:15.0}")
    private double commissionRatePercent = 15.0;

    public double getCommissionRatePercent() {
        return Math.max(0.0, Math.min(100.0, commissionRatePercent));
    }

    public double getRiderSharePercent() {
        return round2(100.0 - getCommissionRatePercent());
    }

    public record FareSplit(double grossFare, double riderEarning, double companyCommission) {}

    public FareSplit calculateSplit(double rawFare) {
        BigDecimal gross = BigDecimal.valueOf(Math.max(0.0, rawFare)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal rate = BigDecimal.valueOf(getCommissionRatePercent())
                .divide(BigDecimal.valueOf(100), 6, RoundingMode.HALF_UP);
        BigDecimal commission = gross.multiply(rate).setScale(2, RoundingMode.HALF_UP);
        BigDecimal riderShare = gross.subtract(commission).setScale(2, RoundingMode.HALF_UP);
        return new FareSplit(gross.doubleValue(), riderShare.doubleValue(), commission.doubleValue());
    }

    @Transactional
    public void recordRideSplit(Booking booking) {
        if (booking == null || booking.getId() == null || booking.getRider() == null) {
            return;
        }
        double gross = booking.getFinalFare() != null
                ? booking.getFinalFare()
                : (booking.getUserEnteredAmount() != null ? booking.getUserEnteredAmount() : 0.0);
        if (gross <= 0.0) {
            return;
        }

        double riderAmount = booking.getRiderEarning() != null
                ? round2(booking.getRiderEarning())
                : calculateSplit(gross).riderEarning();
        double adminAmount = booking.getCompanyCommission() != null
                ? round2(booking.getCompanyCommission())
                : calculateSplit(gross).companyCommission();

        String riderRef = "SPLIT-RIDER-" + booking.getId();
        if (riderAmount > 0.0 && !walletTransactionRepository.existsByReferenceId(riderRef)) {
            Wallet riderWallet = getOrCreateWalletForUpdate(OWNER_RIDER, booking.getRider().getId());
            creditWallet(
                    riderWallet,
                    riderAmount,
                    gross,
                    booking.getId(),
                    riderRef,
                    String.format(Locale.US, "Ride Earning (%.0f%% of ₹%.2f)", getRiderSharePercent(), gross)
            );
        }

        String adminRef = "SPLIT-ADMIN-" + booking.getId();
        if (adminAmount > 0.0 && !walletTransactionRepository.existsByReferenceId(adminRef)) {
            Wallet adminWallet = getOrCreateWalletForUpdate(OWNER_ADMIN, ADMIN_OWNER_ID);
            creditWallet(
                    adminWallet,
                    adminAmount,
                    gross,
                    booking.getId(),
                    adminRef,
                    String.format(Locale.US, "Platform Fee (%.0f%% of ₹%.2f · Booking #%d)",
                            getCommissionRatePercent(), gross, booking.getId())
            );
        }

        log.info("Recorded wallet split for booking {}: gross={}, rider={}, admin={}",
                booking.getId(), gross, riderAmount, adminAmount);
    }

    @Transactional
    public Map<String, Object> withdraw(String ownerType, Long ownerId,
                                        Double rawAmount, String rawMethod, String rawDestination) {
        if (rawAmount == null || !Double.isFinite(rawAmount) || rawAmount <= 0.0) {
            throw new IllegalArgumentException("Withdrawal amount must be greater than ₹0");
        }
        double amount = round2(rawAmount);
        if (amount < 1.0) {
            throw new IllegalArgumentException("Minimum withdrawal amount is ₹1");
        }
        String method = normalizeMethod(rawMethod);
        String destination = normalizeDestination(method, rawDestination);

        Wallet wallet = getOrCreateWalletForUpdate(ownerType, ownerId);
        double available = round2(wallet.getBalance());
        if (amount > available) {
            throw new IllegalStateException(
                    String.format(Locale.US, "Insufficient balance. Available: ₹%.2f", available)
            );
        }

        wallet.setBalance(round2(available - amount));
        wallet.setTotalWithdrawn(round2(wallet.getTotalWithdrawn() + amount));
        walletRepository.save(wallet);

        String referenceId = "WD-" + ownerType + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        String maskedDest = maskDestination(method, destination);
        WalletTransaction tx = WalletTransaction.builder()
                .ownerType(ownerType)
                .ownerId(ownerId)
                .type(TYPE_WITHDRAWAL)
                .amount(amount)
                .payoutMethod(method)
                .payoutDestination(maskedDest)
                .referenceId(referenceId)
                .status("COMPLETED")
                .description(method + " Withdrawal to " + maskedDest + " (Demo Settlement)")
                .build();
        WalletTransaction savedTx = walletTransactionRepository.save(tx);

        log.info("Withdrawal completed: owner={}:{}, amount={}, method={}, ref={}",
                ownerType, ownerId, amount, method, referenceId);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("withdrawal", toTransactionDto(savedTx));
        result.put("wallet", buildSummary(ownerType, ownerId, wallet));
        return result;
    }

    public Map<String, Object> getWalletSummary(String ownerType, Long ownerId) {
        Wallet wallet = walletRepository.findByOwnerTypeAndOwnerId(ownerType, ownerId)
                .orElseGet(() -> Wallet.builder()
                        .ownerType(ownerType)
                        .ownerId(ownerId)
                        .balance(0.0)
                        .totalEarned(0.0)
                        .totalWithdrawn(0.0)
                        .build());
        return buildSummary(ownerType, ownerId, wallet);
    }

    public List<Map<String, Object>> getTransactions(String ownerType, Long ownerId) {
        return walletTransactionRepository
                .findTop50ByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(ownerType, ownerId)
                .stream()
                .map(this::toTransactionDto)
                .toList();
    }

    private void creditWallet(Wallet wallet, double amount, double grossFare,
                              Long bookingId, String referenceId, String description) {
        wallet.setBalance(round2(wallet.getBalance() + amount));
        wallet.setTotalEarned(round2(wallet.getTotalEarned() + amount));
        walletRepository.save(wallet);

        WalletTransaction tx = WalletTransaction.builder()
                .ownerType(wallet.getOwnerType())
                .ownerId(wallet.getOwnerId())
                .type(TYPE_CREDIT)
                .amount(amount)
                .grossFare(round2(grossFare))
                .bookingId(bookingId)
                .referenceId(referenceId)
                .status("COMPLETED")
                .description(description)
                .build();
        walletTransactionRepository.save(tx);
    }

    private Wallet getOrCreateWalletForUpdate(String ownerType, Long ownerId) {
        return walletRepository.findByOwnerTypeAndOwnerIdWithLock(ownerType, ownerId)
                .orElseGet(() -> {
                    try {
                        walletRepository.saveAndFlush(Wallet.builder()
                                .ownerType(ownerType)
                                .ownerId(ownerId)
                                .balance(0.0)
                                .totalEarned(0.0)
                                .totalWithdrawn(0.0)
                                .build());
                    } catch (DataIntegrityViolationException ignored) {
                        // Concurrent creator inserted the row first; lock it below.
                    }
                    return walletRepository.findByOwnerTypeAndOwnerIdWithLock(ownerType, ownerId)
                            .orElseThrow(() -> new IllegalStateException("Unable to initialize wallet"));
                });
    }

    private Map<String, Object> buildSummary(String ownerType, Long ownerId, Wallet wallet) {
        List<Map<String, Object>> txs = getTransactions(ownerType, ownerId);
        double grossRideVolume = round2(walletTransactionRepository
                .findTop50ByOwnerTypeAndOwnerIdOrderByCreatedAtDesc(ownerType, ownerId)
                .stream()
                .filter(tx -> TYPE_CREDIT.equals(tx.getType()) && tx.getGrossFare() != null)
                .mapToDouble(WalletTransaction::getGrossFare)
                .sum());

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("ownerType", ownerType);
        summary.put("availableBalance", round2(wallet.getBalance()));
        summary.put("totalEarned", round2(wallet.getTotalEarned()));
        summary.put("totalWithdrawn", round2(wallet.getTotalWithdrawn()));
        summary.put("commissionRatePercent", getCommissionRatePercent());
        summary.put("riderSharePercent", getRiderSharePercent());
        summary.put("grossRideVolume", grossRideVolume);
        summary.put("simulatedPayouts", true);
        summary.put("transactions", txs);
        return summary;
    }

    private Map<String, Object> toTransactionDto(WalletTransaction tx) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", tx.getId());
        map.put("type", TYPE_CREDIT.equals(tx.getType()) ? "credit" : "debit");
        map.put("txType", tx.getType());
        map.put("amount", round2(tx.getAmount()));
        map.put("grossFare", tx.getGrossFare());
        map.put("bookingId", tx.getBookingId());
        map.put("payoutMethod", tx.getPayoutMethod());
        map.put("payoutDestination", tx.getPayoutDestination());
        map.put("referenceId", tx.getReferenceId());
        map.put("status", tx.getStatus());
        map.put("title", TYPE_CREDIT.equals(tx.getType())
                ? (OWNER_ADMIN.equals(tx.getOwnerType()) ? "Platform Commission" : "Ride Earning")
                : (tx.getPayoutMethod() != null ? tx.getPayoutMethod() + " Withdrawal" : "Withdrawal"));
        map.put("description", tx.getDescription());
        map.put("subtitle", tx.getBookingId() != null
                ? "Booking #" + tx.getBookingId() + " · " + tx.getReferenceId()
                : tx.getReferenceId());
        map.put("createdAt", tx.getCreatedAt() != null ? tx.getCreatedAt() : LocalDateTime.now());
        return map;
    }

    private String normalizeMethod(String rawMethod) {
        String method = rawMethod == null ? "" : rawMethod.trim().toUpperCase(Locale.ROOT);
        if ("UPI".equals(method) || "BANK".equals(method)) {
            return method;
        }
        throw new IllegalArgumentException("Payout method must be UPI or BANK");
    }

    private String normalizeDestination(String method, String rawDestination) {
        String dest = rawDestination == null ? "" : rawDestination.trim();
        if (dest.isBlank() || dest.length() < 4 || dest.length() > 100) {
            throw new IllegalArgumentException(
                    "UPI".equals(method) ? "Enter a valid UPI ID (e.g. name@upi)" : "Enter valid bank account details"
            );
        }
        if ("UPI".equals(method) && !dest.contains("@")) {
            throw new IllegalArgumentException("Enter a valid UPI ID containing '@'");
        }
        return dest;
    }

    private String maskDestination(String method, String dest) {
        if ("UPI".equals(method)) {
            return dest;
        }
        if (dest.length() <= 4) {
            return dest;
        }
        return "••••" + dest.substring(dest.length() - 4);
    }

    public static double round2(double value) {
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }
}
