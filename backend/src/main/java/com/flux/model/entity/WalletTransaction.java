package com.flux.model.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "wallet_transactions",
    indexes = {
        @Index(name = "idx_wallet_tx_owner_created", columnList = "owner_type,owner_id,created_at")
    },
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_wallet_tx_reference", columnNames = {"reference_id"})
    }
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class WalletTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_type", nullable = false, length = 16)
    private String ownerType; // RIDER or ADMIN

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Column(nullable = false, length = 16)
    private String type; // CREDIT or WITHDRAWAL

    @Column(nullable = false)
    private Double amount;

    private Double grossFare;
    private Long bookingId;

    @Column(length = 16)
    private String payoutMethod; // UPI or BANK

    @Column(length = 120)
    private String payoutDestination;

    @Column(name = "reference_id", nullable = false, length = 80)
    private String referenceId;

    @Column(nullable = false, length = 24)
    @Builder.Default
    private String status = "COMPLETED";

    @Column(nullable = false, length = 255)
    private String description;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
