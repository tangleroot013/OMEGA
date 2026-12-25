package com.keystone.health.audit.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.keystone.health.audit.data.PaAuditBridgeRepository
import com.keystone.health.audit.model.AppealDeadlineDto
import com.keystone.health.audit.model.AuditSupportEnvelopeDto
import com.keystone.health.audit.model.DisputeEligibilityDto
import com.keystone.health.audit.model.ReasonCodeDto
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

data class SolCountdownUi(
    val claimId: String,
    val solDeadlineIso: String,
    val solDaysRemaining: Int,
    val appealDeadline: AppealDeadlineDto? = null,
    val eligibility: DisputeEligibilityDto? = null,
)

data class EvidenceSheetUi(
    val claimId: String,
    val reasonCodes: List<ReasonCodeDto>,
    val eligibility: DisputeEligibilityDto?,
)

data class AuditUiState(
    val isLoading: Boolean = false,
    val solCountdown: SolCountdownUi? = null,
    val evidenceSheet: EvidenceSheetUi? = null,
    val errorMessage: String? = null,
)

class AuditViewModel(
    private val repository: PaAuditBridgeRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow(AuditUiState())
    val uiState: StateFlow<AuditUiState> = _uiState.asStateFlow()

    fun loadClaimAudit(
        claimId: String,
        solDeadlineIso: String,
        solDaysRemaining: Int,
        auditRecord: JsonObject = buildJsonObject { put("claim_id", claimId) },
    ) {
        _uiState.update {
            it.copy(
                isLoading = true,
                errorMessage = null,
                solCountdown = SolCountdownUi(
                    claimId = claimId,
                    solDeadlineIso = solDeadlineIso,
                    solDaysRemaining = solDaysRemaining,
                ),
            )
        }

        viewModelScope.launch {
            val result = repository.fetchSupportEnvelope(auditRecord)
            result.fold(
                onSuccess = { envelope -> applyEnvelope(envelope, solDeadlineIso, solDaysRemaining) },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            errorMessage = err.message ?: "Bridge audit failed",
                        )
                    }
                },
            )
        }
    }

    fun openEvidenceSheet() {
        val current = _uiState.value
        val sol = current.solCountdown ?: return
        val codes = current.evidenceSheet?.reasonCodes.orEmpty()
        _uiState.update {
            it.copy(
                evidenceSheet = EvidenceSheetUi(
                    claimId = sol.claimId,
                    reasonCodes = codes,
                    eligibility = sol.eligibility,
                ),
            )
        }
    }

    fun dismissEvidenceSheet() {
        _uiState.update { it.copy(evidenceSheet = null) }
    }

    private fun applyEnvelope(
        envelope: AuditSupportEnvelopeDto,
        solDeadlineIso: String,
        solDaysRemaining: Int,
    ) {
        _uiState.update { prev ->
            val updatedSol = SolCountdownUi(
                claimId = envelope.claimId.ifBlank { prev.solCountdown?.claimId.orEmpty() },
                solDeadlineIso = solDeadlineIso,
                solDaysRemaining = solDaysRemaining,
                appealDeadline = envelope.appealDeadline,
                eligibility = envelope.eligibility,
            )
            val updatedSheet = prev.evidenceSheet?.let { sheet ->
                sheet.copy(
                    claimId = updatedSol.claimId,
                    reasonCodes = envelope.reasonCodes,
                    eligibility = envelope.eligibility,
                )
            } ?: EvidenceSheetUi(
                claimId = updatedSol.claimId,
                reasonCodes = envelope.reasonCodes,
                eligibility = envelope.eligibility,
            ).takeIf { false }

            prev.copy(
                isLoading = false,
                errorMessage = null,
                solCountdown = updatedSol,
                evidenceSheet = updatedSheet,
            )
        }
    }
}
