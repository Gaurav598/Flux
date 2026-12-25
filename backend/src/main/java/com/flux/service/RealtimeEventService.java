package com.flux.service;

import com.flux.model.entity.Booking;
import com.flux.model.entity.Rider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class RealtimeEventService {
    private final SimpMessagingTemplate messagingTemplate;

    public void publishBookingAfterCommit(Booking booking) {
        afterCommit(() -> {
            Map<String, Object> event = new LinkedHashMap<>();
            event.put("eventId", "booking-" + booking.getId() + "-" + booking.getVersion());
            event.put("bookingId", booking.getId());
            event.put("status", booking.getStatus().name());
            event.put("version", booking.getVersion());
            event.put("updatedAt", booking.getUpdatedAt());
            event.put("cancellationReason", booking.getCancellationReason());
            messagingTemplate.convertAndSend("/topic/booking/" + booking.getId() + "/status", event);
            messagingTemplate.convertAndSend("/topic/admin/updates", event);
        });
    }

    public void publishRiderStatusAfterCommit(Rider rider) {
        afterCommit(() -> {
            long ts = System.currentTimeMillis();
            Map<String, Object> event = new LinkedHashMap<>();
            event.put("eventId", "rider-" + rider.getId() + "-" + rider.getStatus().name() + "-" + ts);
            event.put("riderId", rider.getId());
            event.put("status", rider.getStatus().name());
            event.put("subscriptionActive", Boolean.TRUE.equals(rider.getSubscriptionActive()));
            event.put("suspensionReason", rider.getSuspensionReason());
            event.put("rejectionReason", rider.getRejectionReason());
            event.put("updatedAt", rider.getUpdatedAt());
            messagingTemplate.convertAndSend("/topic/rider/" + rider.getId() + "/status", event);
            messagingTemplate.convertAndSend("/topic/admin/updates", event);
        });
    }

    public void publishLocationAfterCommit(Booking booking, Rider rider) {
        afterCommit(() -> {
            LocalDateTime timestamp = rider.getLastLocationUpdate();
            String recordedAtIso = timestamp == null ? null
                    : timestamp.atZone(ZoneId.systemDefault()).toInstant().toString();
            long epochMillis = timestamp == null ? 0
                    : timestamp.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
            Map<String, Object> event = new LinkedHashMap<>();
            event.put("eventId", "location-" + rider.getId() + "-" + epochMillis);
            event.put("bookingId", booking.getId());
            event.put("riderId", rider.getId());
            event.put("latitude", rider.getCurrentLatitude());
            event.put("longitude", rider.getCurrentLongitude());
            event.put("recordedAt", recordedAtIso);
            messagingTemplate.convertAndSend("/topic/booking/" + booking.getId() + "/location", event);
        });
    }

    private void afterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    publishBestEffort(action);
                }
            });
        } else {
            publishBestEffort(action);
        }
    }

    private void publishBestEffort(Runnable action) {
        try {
            action.run();
        } catch (RuntimeException exception) {
            // PostgreSQL remains authoritative; clients reconcile by REST after broker failures.
            log.warn("Realtime publication failed after the authoritative state was saved: {}",
                    exception.getMessage());
        }
    }
}
