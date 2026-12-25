package com.keystone.health.audit.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AuditScreen(
    viewModel: AuditViewModel,
    modifier: Modifier = Modifier,
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()

    Column(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (uiState.isLoading) {
            LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
        }

        uiState.errorMessage?.let { message ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Text(
                    text = message,
                    color = MaterialTheme.colorScheme.error,
                    style = MaterialTheme.typography.bodyMedium,
                    modifier = Modifier.padding(12.dp),
                )
            }
        }

        uiState.solCountdown?.let { sol ->
            SolCountdownCard(
                sol = sol,
                onOpenEvidence = viewModel::openEvidenceSheet,
            )
        }
    }

    val sheetState = uiState.evidenceSheet
    if (sheetState != null) {
        val modalState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = viewModel::dismissEvidenceSheet,
            sheetState = modalState,
        ) {
            EvidenceSheetContent(sheet = sheetState)
        }
    }
}

@Composable
private fun SolCountdownCard(
    sol: SolCountdownUi,
    onOpenEvidence: () -> Unit,
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = "SOL: ${sol.solDaysRemaining} days left (${sol.solDeadlineIso})",
                style = MaterialTheme.typography.titleMedium,
            )
            sol.appealDeadline?.let { appeal ->
                Text(
                    text = "Appeal window: ${appeal.appealDaysRemaining}d (${appeal.windowBasis})",
                    style = MaterialTheme.typography.bodySmall,
                )
            }
            sol.eligibility?.let { elig ->
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (elig.nsaProtected) AssistChip(onClick = {}, label = { Text("NSA") })
                    if (elig.idrEligible) AssistChip(onClick = {}, label = { Text("IDR") })
                }
            }
            Button(onClick = onOpenEvidence) {
                Text("Inspect evidence & codes")
            }
        }
    }
}

@Composable
private fun EvidenceSheetContent(sheet: EvidenceSheetUi) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            text = "Evidence — ${sheet.claimId}",
            style = MaterialTheme.typography.titleLarge,
        )
        HorizontalDivider()
        if (sheet.reasonCodes.isEmpty()) {
            Text(
                text = "No CARC/RARC codes attached yet.",
                style = MaterialTheme.typography.bodyMedium,
            )
        } else {
            sheet.reasonCodes.forEach { code ->
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "${code.system} ${code.code}",
                        style = MaterialTheme.typography.labelLarge,
                    )
                    Text(text = code.summary, style = MaterialTheme.typography.bodyMedium)
                    code.statuteRef?.let { ref ->
                        Text(text = ref, style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }
    }
}
