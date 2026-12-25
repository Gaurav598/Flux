package com.flux.controller;

import com.flux.model.entity.Rider;
import com.flux.model.enums.BookingStatus;
import com.flux.model.enums.RiderStatus;
import com.flux.model.enums.UserRole;
import com.flux.service.BookingService;
import com.flux.service.PaymentService;
import com.flux.service.RiderService;
import com.flux.service.UserService;
import com.flux.service.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final RiderService riderService;
    private final UserService userService;
    private final BookingService bookingService;
    private final PaymentService paymentService;
    private final WalletService walletService;

    @Value("${app.subscription.free-tier-enabled:false}")
    private boolean freeSubscriptionsEnabled;

    @GetMapping("/dashboard")
    public ResponseEntity<?> getDashboardStats() {
        try {
            Map<String, Object> stats = new HashMap<>();
            stats.put("totalUsers", userService.getTotalUserCount());
            stats.put("totalRiders", userService.getUserCountByRole(UserRole.RIDER));
            stats.put("activeRiders", riderService.getOnlineRiderCount());
            stats.put("pendingRiders", riderService.getRiderCountByStatus(RiderStatus.PENDING));
            stats.put("todayBookings", bookingService.getTotalBookingsToday());
            stats.put("activeBookings", bookingService.getActiveBookingCount());
            stats.put("todayRevenue", WalletService.round2(
                    bookingService.getTotalRevenueToday() != null ? bookingService.getTotalRevenueToday() : 0.0));
            stats.put("commissionRatePercent", walletService.getCommissionRatePercent());
            stats.put("riderSharePercent", walletService.getRiderSharePercent());
            stats.put("adminWalletBalance", walletService.getWalletSummary(
                    WalletService.OWNER_ADMIN, WalletService.ADMIN_OWNER_ID).get("availableBalance"));
            
            return ResponseEntity.ok(stats);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/riders/pending")
    public ResponseEntity<?> getPendingRiders() {
        try {
            List<Rider> riders = riderService.getPendingRiders();
            return ResponseEntity.ok(riders);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/riders/{riderId}/approve")
    public ResponseEntity<?> approveRider(@PathVariable Long riderId) {
        try {
            Rider rider = riderService.approveRider(riderId);
            if (freeSubscriptionsEnabled) {
                paymentService.createFreeSubscription(riderId);
                rider = riderService.getRiderById(riderId);
            }
            return ResponseEntity.ok(rider);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", e.getMessage() != null ? e.getMessage() : "Failed to approve rider"
            ));
        }
    }

    @PostMapping("/riders/{riderId}/grant-subscription")
    public ResponseEntity<?> grantRiderSubscription(
            @PathVariable Long riderId,
            @RequestParam(required = false, defaultValue = "30") int days) {
        try {
            if (days < 1 || days > 36500) {
                return ResponseEntity.badRequest().body(Map.of("message", "Days must be between 1 and 36500"));
            }
            Rider rider = riderService.getRiderById(riderId);
            if (rider.getStatus() == RiderStatus.PENDING || rider.getStatus() == RiderStatus.BANNED || rider.getStatus() == RiderStatus.SUSPENDED) {
                return ResponseEntity.badRequest().body(Map.of("message", "Approve or activate the captain before granting a subscription."));
            }
            if (freeSubscriptionsEnabled && days >= 365) {
                paymentService.createFreeSubscription(riderId);
            } else {
                java.time.LocalDateTime now = java.time.LocalDateTime.now();
                riderService.activateSubscription(riderId, now, now.plusDays(days));
            }
            return ResponseEntity.ok(riderService.getRiderById(riderId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", e.getMessage() != null ? e.getMessage() : "Failed to grant subscription"
            ));
        }
    }

    @PostMapping("/riders/{riderId}/reject")
    public ResponseEntity<?> rejectRider(@PathVariable Long riderId, @RequestParam String reason) {
        try {
            Rider rider = riderService.rejectRider(riderId, reason);
            return ResponseEntity.ok(rider);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/riders/active")
    public ResponseEntity<?> getActiveRiders() {
        try {
            List<Rider> riders = riderService.getActiveRiders();
            return ResponseEntity.ok(riders);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/bookings/active")
    public ResponseEntity<?> getActiveBookings() {
        try {
            return ResponseEntity.ok(bookingService.getActiveBookings());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/riders")
    public ResponseEntity<?> getAllRiders(
            @RequestParam(required = false) RiderStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String location) {
        try {
            List<Rider> riders = riderService.getAllRidersWithFilters(status, search, location);
            return ResponseEntity.ok(riders);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/riders/{riderId}")
    public ResponseEntity<?> getRiderDetails(@PathVariable Long riderId) {
        try {
            Rider rider = riderService.getRiderById(riderId);
            return ResponseEntity.ok(rider);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/riders/{riderId}/suspend")
    public ResponseEntity<?> suspendRider(@PathVariable Long riderId, @RequestParam String reason) {
        try {
            Rider rider = riderService.suspendRider(riderId, reason);
            return ResponseEntity.ok(rider);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/riders/{riderId}/activate")
    public ResponseEntity<?> activateRider(@PathVariable Long riderId) {
        try {
            Rider rider = riderService.activateRider(riderId);
            return ResponseEntity.ok(rider);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/bookings")
    public ResponseEntity<?> getAllBookings(
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate) {
        try {
            return ResponseEntity.ok(bookingService.getAllBookingsWithFilters(status, search, startDate, endDate));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/bookings/{bookingId}")
    public ResponseEntity<?> getBookingDetails(@PathVariable Long bookingId) {
        try {
            return ResponseEntity.ok(bookingService.getBookingById(bookingId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers(@RequestParam(required = false) String search) {
        try {
            return ResponseEntity.ok(userService.getAllUsersWithSearch(search));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/users/{userId}")
    public ResponseEntity<?> getUserDetails(@PathVariable Long userId) {
        try {
            return ResponseEntity.ok(userService.getUserById(userId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/analytics")
    public ResponseEntity<?> getAnalytics(
            @RequestParam(required = false, defaultValue = "7") int days) {
        try {
            Map<String, Object> analytics = new HashMap<>();
            // All-time counts
            analytics.put("totalBookings", bookingService.getTotalBookingCount());
            double todayComm = bookingService.getTotalRevenueToday() != null ? bookingService.getTotalRevenueToday() : 0.0;
            double totalComm = bookingService.getTotalRevenue() != null ? bookingService.getTotalRevenue() : 0.0;
            Map<String, Object> adminWallet = walletService.getWalletSummary(
                    WalletService.OWNER_ADMIN, WalletService.ADMIN_OWNER_ID);
            analytics.put("todayRevenue", WalletService.round2(todayComm));
            analytics.put("totalRevenue", WalletService.round2(totalComm));
            analytics.put("adminWalletBalance", adminWallet.get("availableBalance"));
            analytics.put("adminTotalWithdrawn", adminWallet.get("totalWithdrawn"));
            analytics.put("commissionRatePercent", walletService.getCommissionRatePercent());
            analytics.put("riderSharePercent", walletService.getRiderSharePercent());
            analytics.put("activeRiders", riderService.getOnlineRiderCount());
            analytics.put("activeBookings", bookingService.getActiveBookingCount());
            analytics.put("totalUsers", userService.getTotalUserCount());
            analytics.put("totalRiders", userService.getUserCountByRole(com.flux.model.enums.UserRole.RIDER));
            analytics.put("todayBookings", bookingService.getTotalBookingsToday());
            analytics.put("pendingRiders", riderService.getRiderCountByStatus(RiderStatus.PENDING));
            analytics.put("dailyBookings", bookingService.getDailyBookingCounts(days));
            analytics.put("cancelledByUsers", bookingService.getBookingCountByStatus(BookingStatus.CANCELLED_BY_USER));
            analytics.put("cancelledByRiders", bookingService.getBookingCountByStatus(BookingStatus.CANCELLED_BY_RIDER));
            analytics.put("failedBookings", bookingService.getBookingCountByStatus(BookingStatus.NO_RIDERS_AVAILABLE));
            analytics.put("availableRiders", riderService.getRiderCountByStatus(RiderStatus.AVAILABLE));
            analytics.put("staleAvailableRiders", riderService.getStaleAvailableRiderCount());
            return ResponseEntity.ok(analytics);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    public record WithdrawRequest(Double amount, String payoutMethod, String payoutDestination) {}

    @GetMapping("/wallet")
    public ResponseEntity<?> getAdminWallet() {
        try {
            return ResponseEntity.ok(walletService.getWalletSummary(
                    WalletService.OWNER_ADMIN, WalletService.ADMIN_OWNER_ID));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", e.getMessage() != null ? e.getMessage() : "Failed to load admin wallet"
            ));
        }
    }

    @PostMapping("/wallet/withdraw")
    public ResponseEntity<?> withdrawFromAdminWallet(@RequestBody WithdrawRequest body) {
        try {
            return ResponseEntity.ok(walletService.withdraw(
                    WalletService.OWNER_ADMIN,
                    WalletService.ADMIN_OWNER_ID,
                    body.amount(),
                    body.payoutMethod(),
                    body.payoutDestination()
            ));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message", e.getMessage() != null ? e.getMessage() : "Withdrawal failed"
            ));
        }
    }
}
