package com.flux.service;

import com.flux.model.entity.Booking;
import com.flux.model.entity.Notification;
import com.flux.model.entity.User;
import com.flux.repository.BookingRepository;
import com.flux.repository.NotificationRepository;
import com.flux.repository.RiderRepository;
import com.flux.repository.UserRepository;
import com.google.firebase.messaging.FirebaseMessaging;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {
    @Mock NotificationRepository notificationRepository;
    @Mock BookingRepository bookingRepository;
    @Mock UserService userService;
    @Mock UserRepository userRepository;
    @Mock RiderRepository riderRepository;
    @Mock SimpMessagingTemplate messagingTemplate;
    @Mock FirebaseMessaging firebaseMessaging;
    @InjectMocks NotificationService service;

    @Test
    void userCannotMarkAnotherUsersNotificationRead() {
        Notification notification = Notification.builder()
                .id(5L)
                .user(User.builder().id(10L).build())
                .isRead(false)
                .build();
        when(notificationRepository.findById(5L)).thenReturn(Optional.of(notification));

        assertThrows(AccessDeniedException.class, () -> service.markAsRead(5L, 11L));
        verify(notificationRepository, never()).save(notification);
    }

    @Test
    void createNotificationAttachesManagedBookingReference() {
        User user = User.builder().id(10L).build();
        Booking managedBooking = Booking.builder().id(42L).version(0L).build();
        when(userService.getUserById(10L)).thenReturn(user);
        when(bookingRepository.findById(42L)).thenReturn(Optional.of(managedBooking));
        when(notificationRepository.save(any(Notification.class))).thenAnswer(invocation -> {
            Notification saved = invocation.getArgument(0);
            saved.setId(99L);
            return saved;
        });

        Notification created = service.createNotification(10L, "New Booking", "Tap to bid", "NEW_BOOKING", 42L);

        assertSame(managedBooking, created.getBooking());
        verify(bookingRepository).findById(42L);
    }
}
