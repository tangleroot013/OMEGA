package com.keystone.health.claimaudit

data class ClaimAuditUiState(
    val isLoading: Boolean = false,
    val sol: SolCountdownDto? = null,
    val findings: List<EvidenceFindingDto> = emptyList(),
    val activeEvidence: EvidenceFindingDto? = null,
    val errorMessage: String? = null,
)