package com.keystone.health.data.db.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.keystone.health.data.db.entity.NcciPtpEditEntity

data class NcciDiffRow(
    val naturalKey: String,
    val rowHash: String,
    val modifierIndicator: Int,
    val effectiveDate: String,
    val deletionDate: String?,
    val priorTo1996: Boolean,
    val rationaleCode: String?
)

@Dao
interface NcciPtpEditDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(rows: List<NcciPtpEditEntity>)

    @Query(
        """
        SELECT
            (setting || '|' || column1Cpt || '|' || column2Cpt) AS naturalKey,
            rowHash,
            modifierIndicator,
            effectiveDate,
            deletionDate,
            priorTo1996,
            rationaleCode
        FROM ncci_ptp_edits
        WHERE packId = :packId
          AND (setting || '|' || column1Cpt || '|' || column2Cpt) > :afterKey
        ORDER BY naturalKey ASC
        LIMIT :limit
        """
    )
    suspend fun fetchSliceAfter(packId: String, afterKey: String, limit: Int): List<NcciDiffRow>

    @Query(
        """
        SELECT
            (setting || '|' || column1Cpt || '|' || column2Cpt) AS naturalKey,
            rowHash,
            modifierIndicator,
            effectiveDate,
            deletionDate,
            priorTo1996,
            rationaleCode
        FROM ncci_ptp_edits
        WHERE packId = :packId
          AND (setting || '|' || column1Cpt || '|' || column2Cpt) IN (:keys)
        """
    )
    suspend fun fetchByNaturalKeys(packId: String, keys: List<String>): List<NcciDiffRow>

    @Query("SELECT COUNT(*) FROM ncci_ptp_edits WHERE packId = :packId")
    suspend fun countPackRows(packId: String): Int
}
