package com.keystone.health.data.db.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.keystone.health.data.db.entity.AuditClaimEntity
import com.keystone.health.data.db.entity.ClaimImpactFindingEntity
import com.keystone.health.data.db.entity.EobLineItemEntity

@Dao
interface ClaimAuditDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertClaims(claims: List<AuditClaimEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertLines(lines: List<EobLineItemEntity>)

    @Query("SELECT * FROM audit_claims WHERE dateOfService BETWEEN :fromDate AND :toDate ORDER BY dateOfService ASC, claimId ASC")
    suspend fun claimsInDateRange(fromDate: String, toDate: String): List<AuditClaimEntity>

    @Query("SELECT * FROM eob_line_items WHERE claimId IN (:claimIds) ORDER BY claimId ASC, lineNumber ASC")
    suspend fun linesForClaims(claimIds: List<String>): List<EobLineItemEntity>

    @Query("DELETE FROM claim_impact_findings WHERE diffBasePackId = :baseId AND diffTargetPackId = :targetId AND domain = :domain")
    suspend fun clearFindings(baseId: String, targetId: String, domain: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertFindings(findings: List<ClaimImpactFindingEntity>)

    @Query("SELECT * FROM claim_impact_findings WHERE claimId = :claimId ORDER BY severity ASC, ruleCode ASC")
    suspend fun findingsForClaim(claimId: String): List<ClaimImpactFindingEntity>
}
