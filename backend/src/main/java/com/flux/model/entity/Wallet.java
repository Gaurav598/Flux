package com.flux.model.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "wallets",
    uniqueConstraints = @UniqueConstraint(name = "uk_wallet_owner", columnNames = {"owner_type", "owner_id"})
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class Wallet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_type", nullable = false, length = 16)
    private String ownerType; // RIDER or ADMIN

    @Column(name = "owner_id", nullable = false)
    private Long ownerId; // rider.id for RIDER, 0L for platform ADMIN treasury

    @Column(nullable = false)
    @Builder.Default
    private Double balance = 0.0;

    @Column(nullable = false)
    @Builder.Default
    private Double totalEarned = 0.0;

    @Column(nullable = false)
    @Builder.Default
    private Double totalWithdrawn = 0.0;

    @Version
    private Long version;

    @CreatedDate
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    private LocalDateTime updatedAt;
}
