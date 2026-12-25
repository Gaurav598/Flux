package com.flux.service;

import com.flux.model.entity.Booking;
import com.flux.model.entity.Rider;
import com.flux.model.entity.Wallet;
import com.flux.model.entity.WalletTransaction;
import com.flux.repository.WalletRepository;
import com.flux.repository.WalletTransactionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WalletServiceTest {
    @Mock WalletRepository walletRepository;
    @Mock WalletTransactionRepository walletTransactionRepository;
    @InjectMocks WalletService walletService;

    @Test
    void calculatesExact85To15Split() {
        WalletService.FareSplit split = walletService.calculateSplit(199.0);
        assertEquals(199.0, split.grossFare());
        assertEquals(29.85, split.companyCommission());
        assertEquals(169.15, split.riderEarning());
        assertEquals(split.grossFare(), WalletService.round2(split.riderEarning() + split.companyCommission()));
    }

    @Test
    void recordsRideSplitOncePerBooking() {
        Wallet riderWallet = Wallet.builder().ownerType("RIDER").ownerId(7L).balance(0.0).totalEarned(0.0).totalWithdrawn(0.0).build();
        Wallet adminWallet = Wallet.builder().ownerType("ADMIN").ownerId(0L).balance(0.0).totalEarned(0.0).totalWithdrawn(0.0).build();
        Booking booking = Booking.builder().id(55L).rider(Rider.builder().id(7L).build()).finalFare(1000.0).riderEarning(850.0).companyCommission(150.0).build();

        when(walletTransactionRepository.existsByReferenceId("SPLIT-RIDER-55")).thenReturn(false);
        when(walletTransactionRepository.existsByReferenceId("SPLIT-ADMIN-55")).thenReturn(false);
        when(walletRepository.findByOwnerTypeAndOwnerIdWithLock("RIDER", 7L)).thenReturn(Optional.of(riderWallet));
        when(walletRepository.findByOwnerTypeAndOwnerIdWithLock("ADMIN", 0L)).thenReturn(Optional.of(adminWallet));

        walletService.recordRideSplit(booking);

        assertEquals(850.0, riderWallet.getBalance());
        assertEquals(150.0, adminWallet.getBalance());
        verify(walletTransactionRepository, times(2)).save(any(WalletTransaction.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void withdrawDebitsBalanceAndRejectsInsufficientFunds() {
        Wallet wallet = Wallet.builder().ownerType("RIDER").ownerId(7L).balance(500.0).totalEarned(500.0).totalWithdrawn(0.0).build();
        when(walletRepository.findByOwnerTypeAndOwnerIdWithLock("RIDER", 7L)).thenReturn(Optional.of(wallet));
        when(walletTransactionRepository.save(any(WalletTransaction.class))).thenAnswer(inv -> {
            WalletTransaction tx = inv.getArgument(0);
            tx.setId(1L);
            return tx;
        });
        lenient().when(walletTransactionRepository.findTop50ByOwnerTypeAndOwnerIdOrderByCreatedAtDesc("RIDER", 7L))
                .thenReturn(List.of());

        Map<String, Object> result = walletService.withdraw("RIDER", 7L, 200.0, "UPI", "captain@upi");
        Map<String, Object> summary = (Map<String, Object>) result.get("wallet");
        assertEquals(300.0, wallet.getBalance());
        assertEquals(200.0, wallet.getTotalWithdrawn());
        assertEquals(300.0, summary.get("availableBalance"));

        assertThrows(IllegalStateException.class,
                () -> walletService.withdraw("RIDER", 7L, 400.0, "UPI", "captain@upi"));
        assertThrows(IllegalArgumentException.class,
                () -> walletService.withdraw("RIDER", 7L, 50.0, "UPI", "invalid-upi"));
        verify(walletTransactionRepository, times(1)).save(any(WalletTransaction.class));
    }

    @Test
    void skipsDuplicateSplitReference() {
        Booking booking = Booking.builder().id(55L).rider(Rider.builder().id(7L).build()).finalFare(100.0).build();
        when(walletTransactionRepository.existsByReferenceId("SPLIT-RIDER-55")).thenReturn(true);
        when(walletTransactionRepository.existsByReferenceId("SPLIT-ADMIN-55")).thenReturn(true);

        walletService.recordRideSplit(booking);

        verify(walletRepository, never()).save(any());
        verify(walletTransactionRepository, never()).save(any());
    }
}
