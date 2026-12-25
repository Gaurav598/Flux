package com.flux.repository;

import com.flux.model.entity.Wallet;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WalletRepository extends JpaRepository<Wallet, Long> {
    Optional<Wallet> findByOwnerTypeAndOwnerId(String ownerType, Long ownerId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM Wallet w WHERE w.ownerType = :ownerType AND w.ownerId = :ownerId")
    Optional<Wallet> findByOwnerTypeAndOwnerIdWithLock(@Param("ownerType") String ownerType,
                                                       @Param("ownerId") Long ownerId);
}
