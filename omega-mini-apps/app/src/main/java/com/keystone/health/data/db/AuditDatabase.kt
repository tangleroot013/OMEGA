package com.keystone.health.data.db

import androidx.room.Database
import androidx.room.RoomDatabase
import com.keystone.health.data.db.dao.ClaimAuditDao
import com.keystone.health.data.db.dao.NcciPtpEditDao
import com.keystone.health.data.db.dao.PackDiffDao
import com.keystone.health.data.db.dao.PidRateFilingDao
import com.keystone.health.data.db.dao.RulePackDao
import com.keystone.health.data.db.entity.AuditClaimEntity
import com.keystone.health.data.db.entity.ClaimImpactFindingEntity
import com.keystone.health.data.db.entity.EobLineItemEntity
import com.keystone.health.data.db.entity.GpciLocalityEntity
import com.keystone.health.data.db.entity.NcciPtpEditEntity
import com.keystone.health.data.db.entity.PackDiffEntryEntity
import com.keystone.health.data.db.entity.PidRateFilingEntity
import com.keystone.health.data.db.entity.RulePackEntity
import com.keystone.health.data.db.entity.ZipToLocalityEntity

@Database(
    entities = [
        RulePackEntity::class,
        PidRateFilingEntity::class,
        GpciLocalityEntity::class,
        ZipToLocalityEntity::class,
        NcciPtpEditEntity::class,
        PackDiffEntryEntity::class,
        AuditClaimEntity::class,
        EobLineItemEntity::class,
        ClaimImpactFindingEntity::class
    ],
    version = 1,
    exportSchema = true
)
abstract class AuditDatabase : RoomDatabase() {
    abstract fun rulePackDao(): RulePackDao
    abstract fun pidRateFilingDao(): PidRateFilingDao
    abstract fun ncciPtpEditDao(): NcciPtpEditDao
    abstract fun packDiffDao(): PackDiffDao
    abstract fun claimAuditDao(): ClaimAuditDao
}
