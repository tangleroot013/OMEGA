package com.keystone.health.data.db.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.keystone.health.data.db.entity.PackDiffEntryEntity

@Dao
interface PackDiffDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDiffEntries(entries: List<PackDiffEntryEntity>)

    @Query(
        """
        DELETE FROM pack_diff_entries
        WHERE basePackId = :basePackId
          AND targetPackId = :targetPackId
          AND domain = :domain
        """
    )
    suspend fun clearDiff(basePackId: String, targetPackId: String, domain: String)

    @Query(
        """
        SELECT *
        FROM pack_diff_entries
        WHERE basePackId = :basePackId
          AND targetPackId = :targetPackId
          AND domain = :domain
          AND changeType = :changeType
        ORDER BY naturalKey ASC
        """
    )
    suspend fun entriesByType(
        basePackId: String,
        targetPackId: String,
        domain: String,
        changeType: String
    ): List<PackDiffEntryEntity>
}
