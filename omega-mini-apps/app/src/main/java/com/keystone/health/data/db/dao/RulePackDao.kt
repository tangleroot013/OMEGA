package com.keystone.health.data.db.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.keystone.health.data.db.entity.RulePackEntity

@Dao
interface RulePackDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(rows: List<RulePackEntity>)

    @Query("SELECT * FROM rule_packs WHERE packId = :packId LIMIT 1")
    suspend fun getById(packId: String): RulePackEntity?

    @Query("SELECT * FROM rule_packs WHERE domain = :domain ORDER BY effectiveFrom DESC, importedAtEpochMs DESC")
    suspend fun listByDomain(domain: String): List<RulePackEntity>
}
