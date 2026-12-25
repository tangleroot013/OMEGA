package com.keystone.health

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewmodel.compose.viewModel
import com.keystone.health.audit.data.ChaquopyBridgeInvoker
import com.keystone.health.audit.data.PaAuditBridgeRepository
import com.keystone.health.audit.ui.AuditScreen
import com.keystone.health.audit.ui.AuditViewModel
import com.keystone.health.ui.theme.KeystoneHealthTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            KeystoneHealthTheme {
                KeystoneHealthApp()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun KeystoneHealthApp() {
    val auditViewModel: AuditViewModel = viewModel(
        factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                val repository = PaAuditBridgeRepository(ChaquopyBridgeInvoker())
                return AuditViewModel(repository) as T
            }
        }
    )

    LaunchedEffect(Unit) {
        // Default load: real-world parameter context surfaced by the Python/Chaquopy bridge.
        auditViewModel.loadClaimAudit(
            claimId = "PA-RATE-2027-SAMPLE",
            solDeadlineIso = "2029-12-25",
            solDaysRemaining = 1095,
        )
    }

    Scaffold(
        topBar = { TopAppBar(title = { Text("Keystone Health") }) }
    ) { innerPadding ->
        Surface(
            modifier = Modifier.fillMaxSize().padding(innerPadding),
            color = MaterialTheme.colorScheme.background,
        ) {
            AuditScreen(viewModel = auditViewModel)
        }
    }
}
