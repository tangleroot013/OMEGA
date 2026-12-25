package com.keystone.health.data.db.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.keystone.health.data.db.entity.PidRateFilingEntity

data class PidDiffRow(
    val naturalKey: String,
    val rowHash: String,
    val filingStage: String,
    val requestedRateMicros: Long,
    val approvedRateMicros: Long?,
    val priorRateMicros: Long?,
    val deltaPctScaled: Long?,
    val coinsuranceBps: Int?
)

@Dao
interface PidRateFilingDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(rows: List<PidRateFilingEntity>)

    @Query(
        """
        SELECT
            (serffTrackingId || '|' || planId || '|' || ratingArea || '|' || ageBand) AS naturalKey,
            rowHash,
            filingStage,
            requestedRateMicros,
            approvedRateMicros,
            priorRateMicros,
            deltaPctScaled,
            coinsuranceBps
        FROM pid_rate_filings
        WHERE packId = :packId
          AND (serffTrackingId || '|' || planId || '|' || ratingArea || '|' || ageBand) > :afterKey
        ORDER BY naturalKey ASC
        LIMIT :limit
        """
    )
    suspend fun fetchSliceAfter(packId: String, afterKey: String, limit: Int): List<PidDiffRow>

    @Query(
        """
        SELECT
            (serffTrackingId || '|' || planId || '|' || ratingArea || '|' || ageBand) AS naturalKey,
            rowHash,
            filingStage,
            requestedRateMicros,
            approvedRateMicros,
            priorRateMicros,
            deltaPctScaled,
            coinsuranceBps
        FROM pid_rate_filings
        WHERE packId = :packId
          AND (serffTrackingId || '|' || planId || '|' || ratingArea || '|' || ageBand) IN (:keys)
        """
    )
    suspend fun fetchByNaturalKeys(packId: String, keys: List<String>): List<PidDiffRow>

    @Query("SELECT COUNT(*) FROM pid_rate_filings WHERE packId = :packId")
    suspend fun countPackRows(packId: String): Int
}
