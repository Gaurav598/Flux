package com.flux.service;

import com.flux.model.entity.Booking;
import com.flux.model.entity.Rider;
import com.flux.model.entity.User;
import com.flux.model.enums.BookingStatus;
import com.flux.model.enums.RiderStatus;
import com.flux.repository.BookingRepository;
import com.flux.repository.RiderRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class RiderService {

    private final RiderRepository riderRepository;
    private final UserService userService;
    private final BookingRepository bookingRepository;
    private final RealtimeEventService realtimeEventService;
    private final WalletService walletService;

    /**
     * Get existing rider profile or create a basic one for a user.
     * This ensures every rider user has a rider profile entry.
     */
    @Transactional
    public Rider getOrCreateRiderForUser(Long userId) {
        try {
            return getRiderByUserId(userId);
        } catch (RuntimeException e) {
            // Create a basic rider profile
            User user = userService.getUserById(userId);
            Rider rider = Rider.builder()
                    .user(user)
                    .status(RiderStatus.PENDING)
                    .averageRating(5.0)
                    .totalRides(0)
                    .totalRatings(0)
                    .cancellationCount(0)
                    .acceptanceRate(100.0)
                    .build();
            Rider savedRider = riderRepository.save(rider);
            log.info("Created pending rider profile for user: {}", userId);
            return savedRider;
        }
    }

    @Transactional
    public Rider createRiderApplication(User user, Rider riderData) {
        Rider rider = Rider.builder()
                .user(user)
                .dateOfBirth(riderData.getDateOfBirth())
                .gender(riderData.getGender())
                .homeAddress(riderData.getHomeAddress())
                .vehicleType(riderData.getVehicleType())
                .vehicleMake(riderData.getVehicleMake())
                .vehicleModel(riderData.getVehicleModel())
                .vehicleYear(riderData.getVehicleYear())
                .vehicleRegistrationNumber(riderData.getVehicleRegistrationNumber())
                .vehicleColor(riderData.getVehicleColor())
                .bankAccountNumber(riderData.getBankAccountNumber())
                .bankIfscCode(riderData.getBankIfscCode())
                .bankAccountHolderName(riderData.getBankAccountHolderName())
                .status(RiderStatus.PENDING)
                .build();

        Rider savedRider = riderRepository.save(rider);
        log.info("Rider application created for user: {}", user.getId());
        return savedRider;
    }

    public Rider getRiderById(Long riderId) {
        return riderRepository.findById(riderId)
                .orElseThrow(() -> new RuntimeException("Rider not found"));
    }

    @Transactional
    public Rider getRiderByIdWithLock(Long riderId) {
        return riderRepository.findByIdWithLock(riderId)
                .orElseThrow(() -> new RuntimeException("Rider not found"));
    }

    public void requireEligibleForTrips(Rider rider) {
        if (rider.getStatus() != RiderStatus.APPROVED
                && rider.getStatus() != RiderStatus.AVAILABLE
                && rider.getStatus() != RiderStatus.ACTIVE
                && rider.getStatus() != RiderStatus.OFFLINE) {
            throw new IllegalStateException("Your captain account must be approved by an admin before going online.");
        }
        if (!Boolean.TRUE.equals(rider.getSubscriptionActive())
                || rider.getSubscriptionEndDate() == null
                || !rider.getSubscriptionEndDate().isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("An active captain subscription is required before going online.");
        }
        if (rider.getVehicleType() == null || rider.getVehicleType().isBlank()) {
            throw new IllegalStateException("Please add your vehicle details in Profile before going online.");
        }
    }

    public Rider getRiderByUserId(Long userId) {
        return riderRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("Rider not found for this user"));
    }

    @Transactional
    public Rider updateBasicProfile(Long riderId, String vehicleModel, String vehicleRegistrationNumber, String vehicleType) {
        Rider rider = getRiderById(riderId);
        if (vehicleModel != null && !vehicleModel.isBlank()) {
            rider.setVehicleModel(vehicleModel.trim());
        }
        if (vehicleRegistrationNumber != null && !vehicleRegistrationNumber.isBlank()) {
            rider.setVehicleRegistrationNumber(vehicleRegistrationNumber.trim());
        }
        if (vehicleType != null && !vehicleType.isBlank()) {
            rider.setVehicleType(vehicleType.trim());
        }
        return riderRepository.save(rider);
    }

    @Transactional
    public Rider updateRiderDocuments(Long riderId, Rider documentUrls) {
        Rider rider = getRiderById(riderId);
        
        if (documentUrls.getDrivingLicenseUrl() != null) {
            rider.setDrivingLicenseUrl(documentUrls.getDrivingLicenseUrl());
        }
        if (documentUrls.getAadharCardUrl() != null) {
            rider.setAadharCardUrl(documentUrls.getAadharCardUrl());
        }
        if (documentUrls.getPanCardUrl() != null) {
            rider.setPanCardUrl(documentUrls.getPanCardUrl());
        }
        if (documentUrls.getVehicleRcUrl() != null) {
            rider.setVehicleRcUrl(documentUrls.getVehicleRcUrl());
        }
        if (documentUrls.getVehicleInsuranceUrl() != null) {
            rider.setVehicleInsuranceUrl(documentUrls.getVehicleInsuranceUrl());
        }
        if (documentUrls.getVehiclePucUrl() != null) {
            rider.setVehiclePucUrl(documentUrls.getVehiclePucUrl());
        }
        if (documentUrls.getVehiclePhotoUrl() != null) {
            rider.setVehiclePhotoUrl(documentUrls.getVehiclePhotoUrl());
        }
        if (documentUrls.getSelfieWithVehicleUrl() != null) {
            rider.setSelfieWithVehicleUrl(documentUrls.getSelfieWithVehicleUrl());
        }

        return riderRepository.save(rider);
    }

    @Transactional
    public Rider approveRider(Long riderId) {
        Rider rider = getRiderById(riderId);
        rider.setStatus(RiderStatus.APPROVED);
        Rider savedRider = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(savedRider);
        log.info("Rider approved: {}", riderId);
        return savedRider;
    }

    @Transactional
    public Rider rejectRider(Long riderId, String reason) {
        Rider rider = getRiderById(riderId);
        rider.setStatus(RiderStatus.BANNED);
        rider.setRejectionReason(reason);
        Rider savedRider = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(savedRider);
        log.info("Rider rejected: {} with reason: {}", riderId, reason);
        return savedRider;
    }

    @Transactional
    public Rider activateSubscription(Long riderId, LocalDateTime startDate, LocalDateTime endDate) {
        Rider rider = getRiderById(riderId);
        rider.setSubscriptionStartDate(startDate);
        rider.setSubscriptionEndDate(endDate);
        rider.setSubscriptionActive(true);
        rider.setStatus(RiderStatus.ACTIVE);
        Rider savedRider = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(savedRider);
        log.info("Subscription activated for rider: {}", riderId);
        return savedRider;
    }

    @Transactional
    public void deactivateSubscription(Long riderId) {
        Rider rider = getRiderById(riderId);
        rider.setSubscriptionActive(false);
        rider.setStatus(RiderStatus.INACTIVE);
        Rider savedRider = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(savedRider);
        log.info("Subscription deactivated for rider: {}", riderId);
    }

    @Transactional
    public void updateRiderLocation(Long riderId, Double latitude, Double longitude) {
        Rider rider = getRiderById(riderId);
        if (latitude == null || latitude < -90 || latitude > 90
                || longitude == null || longitude < -180 || longitude > 180) {
            throw new IllegalArgumentException("Invalid location coordinates");
        }
        LocalDateTime now = LocalDateTime.now();
        if (rider.getLastLocationUpdate() != null
                && rider.getLastLocationUpdate().plusSeconds(2).isAfter(now)) {
            throw new IllegalStateException("Location updates are limited to one every 2 seconds");
        }
        rider.setCurrentLatitude(latitude);
        rider.setCurrentLongitude(longitude);
        rider.setLastLocationUpdate(now);
        riderRepository.save(rider);
        bookingRepository.findFirstByRiderIdAndStatusInOrderByUpdatedAtDesc(
                        riderId,
                        List.of(BookingStatus.ACCEPTED, BookingStatus.RIDER_EN_ROUTE,
                                BookingStatus.RIDER_ARRIVED, BookingStatus.IN_PROGRESS))
                .ifPresent(booking -> realtimeEventService.publishLocationAfterCommit(booking, rider));
    }

    @Transactional
    public void updateOwnAvailability(Long riderId, RiderStatus status) {
        if (status != RiderStatus.AVAILABLE && status != RiderStatus.OFFLINE) {
            throw new IllegalArgumentException("Riders may only select AVAILABLE or OFFLINE");
        }
        Rider rider = getRiderById(riderId);
        if (status == RiderStatus.AVAILABLE) {
            requireEligibleForTrips(rider);
        }
        rider.setStatus(status);
        Rider savedRider = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(savedRider);
    }

    @Transactional
    public void updateRiderStatus(Long riderId, RiderStatus status) {
        Rider rider = getRiderById(riderId);
        rider.setStatus(status);
        Rider savedRider = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(savedRider);
        log.info("Rider {} status updated to: {}", riderId, status);
    }

    @Transactional
    public void incrementRideCount(Long riderId) {
        Rider rider = getRiderById(riderId);
        rider.setTotalRides(rider.getTotalRides() + 1);
        riderRepository.save(rider);
    }

    @Transactional
    public void updateRiderRating(Long riderId, Integer newRating) {
        Rider rider = getRiderById(riderId);
        int totalRatings = rider.getTotalRatings();
        double currentAvg = rider.getAverageRating();
        
        double newAvg = ((currentAvg * totalRatings) + newRating) / (totalRatings + 1);
        rider.setAverageRating(newAvg);
        rider.setTotalRatings(totalRatings + 1);
        
        riderRepository.save(rider);
        log.info("Rider {} rating updated to: {}", riderId, newAvg);
    }

    @Transactional
    public void incrementCancellationCount(Long riderId) {
        Rider rider = getRiderById(riderId);
        rider.setCancellationCount(rider.getCancellationCount() + 1);
        
        int totalRides = rider.getTotalRides();
        int cancellations = rider.getCancellationCount();
        double acceptanceRate = totalRides == 0 ? 100.0 : ((double) (totalRides - cancellations) / totalRides) * 100;
        rider.setAcceptanceRate(acceptanceRate);
        
        riderRepository.save(rider);
    }

    public Map<String, Object> getRiderStats(Long riderId) {
        Rider rider = getRiderById(riderId);
        List<Booking> completedBookings = bookingRepository.findByRiderIdAndStatus(riderId, BookingStatus.COMPLETED);
        
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        LocalDateTime startOfWeek = LocalDate.now().minusWeeks(1).atStartOfDay();
        LocalDateTime startOfMonth = LocalDate.now().minusMonths(1).atStartOfDay();

        double earningsToday = completedBookings.stream()
                .filter(b -> completedAt(b).isAfter(startOfDay))
                .mapToDouble(this::riderEarning)
                .sum();

        double earningsWeek = completedBookings.stream()
                .filter(b -> completedAt(b).isAfter(startOfWeek))
                .mapToDouble(this::riderEarning)
                .sum();

        double earningsMonth = completedBookings.stream()
                .filter(b -> completedAt(b).isAfter(startOfMonth))
                .mapToDouble(this::riderEarning)
                .sum();

        Map<String, Object> walletSummary = walletService.getWalletSummary(WalletService.OWNER_RIDER, riderId);
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalRides", rider.getTotalRides());
        stats.put("averageRating", rider.getAverageRating());
        stats.put("acceptanceRate", rider.getAcceptanceRate());
        stats.put("earningsToday", WalletService.round2(earningsToday));
        stats.put("earningsWeek", WalletService.round2(earningsWeek));
        stats.put("earningsMonth", WalletService.round2(earningsMonth));
        stats.put("walletBalance", walletSummary.get("availableBalance"));
        stats.put("totalEarned", walletSummary.get("totalEarned"));
        stats.put("totalWithdrawn", walletSummary.get("totalWithdrawn"));
        stats.put("commissionRatePercent", walletSummary.get("commissionRatePercent"));
        stats.put("riderSharePercent", walletSummary.get("riderSharePercent"));
        
        return stats;
    }

    public List<Map<String, Object>> getRiderTransactions(Long riderId) {
        List<Map<String, Object>> walletTxs = walletService.getTransactions(WalletService.OWNER_RIDER, riderId);
        if (!walletTxs.isEmpty()) {
            return walletTxs;
        }
        List<Booking> completedBookings = bookingRepository.findByRiderIdAndStatus(riderId, BookingStatus.COMPLETED);
        
        return completedBookings.stream()
                .map(booking -> {
                    Map<String, Object> transaction = new HashMap<>();
                    transaction.put("id", booking.getId());
                    transaction.put("bookingId", booking.getId());
                    transaction.put("type", "credit");
                    transaction.put("amount", WalletService.round2(riderEarning(booking)));
                    transaction.put("title", "Ride Earning");
                    transaction.put("description", booking.getServiceType() + " - " + booking.getPickupAddress());
                    transaction.put("subtitle", "Booking #" + booking.getId());
                    transaction.put("createdAt", booking.getCompletedAt() != null ? booking.getCompletedAt() : booking.getUpdatedAt());
                    return transaction;
                })
                .sorted((a, b) -> ((LocalDateTime) b.get("createdAt")).compareTo((LocalDateTime) a.get("createdAt")))
                .limit(20)
                .toList();
    }

    private double riderEarning(Booking booking) {
        return booking.getRiderEarning() != null
                ? booking.getRiderEarning()
                : (booking.getFinalFare() != null ? booking.getFinalFare() : 0.0);
    }

    private LocalDateTime completedAt(Booking booking) {
        return booking.getCompletedAt() != null ? booking.getCompletedAt() : booking.getUpdatedAt();
    }

    public List<Rider> getPendingRiders() {
        return riderRepository.findByStatus(RiderStatus.PENDING);
    }

    public List<Rider> getActiveRiders() {
        return riderRepository.findByStatus(RiderStatus.ACTIVE);
    }

    public List<Rider> getNearbyAvailableRiders(Double latitude, Double longitude, Double radiusKm) {
        return riderRepository.findNearbyAvailableRiders(latitude, longitude, radiusKm, RiderStatus.AVAILABLE);
    }

    public List<Rider> getNearbyAvailableRidersByVehicleType(Double latitude, Double longitude, Double radiusKm, String vehicleType) {
        return riderRepository.findNearbyAvailableRidersByVehicleType(latitude, longitude, radiusKm, RiderStatus.AVAILABLE, vehicleType);
    }

    public long getRiderCountByStatus(RiderStatus status) {
        return riderRepository.countByStatus(status);
    }

    public long getOnlineRiderCount() {
        return riderRepository.countByStatusIn(List.of(RiderStatus.AVAILABLE, RiderStatus.ON_RIDE));
    }

    public long getStaleAvailableRiderCount() {
        return riderRepository.countStaleByStatus(RiderStatus.AVAILABLE, LocalDateTime.now().minusSeconds(30));
    }

    public List<Rider> getAllRidersWithFilters(RiderStatus status, String search, String location) {
        if (status != null) {
            return riderRepository.findByStatus(status);
        }
        return riderRepository.findAll();
    }

    @Transactional
    public Rider suspendRider(Long riderId, String reason) {
        Rider rider = getRiderById(riderId);
        rider.setStatus(RiderStatus.SUSPENDED);
        rider.setSuspensionReason(reason);
        Rider saved = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(saved);
        log.info("Rider {} suspended. Reason: {}", riderId, reason);
        return saved;
    }

    @Transactional
    public Rider activateRider(Long riderId) {
        Rider rider = getRiderById(riderId);
        rider.setStatus(RiderStatus.ACTIVE);
        rider.setSuspensionReason(null);
        Rider saved = riderRepository.save(rider);
        realtimeEventService.publishRiderStatusAfterCommit(saved);
        log.info("Rider {} activated", riderId);
        return saved;
    }
}
