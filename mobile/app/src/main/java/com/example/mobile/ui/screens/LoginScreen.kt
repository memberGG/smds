package com.example.mobile.ui.screens

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.mobile.api.RetrofitClient
import com.example.mobile.api.TokenHolder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun LoginScreen(onLogin: (staffId: Int, staffName: String) -> Unit) {
    val context        = LocalContext.current
    val scope          = rememberCoroutineScope()
    val keyboardCtrl   = LocalSoftwareKeyboardController.current

    var selectedId     by remember { mutableIntStateOf(1) }
    var loading        by remember { mutableStateOf(false) }
    var errorMsg       by remember { mutableStateOf<String?>(null) }

    var showSettings   by remember { mutableStateOf(false) }
    var apiUrlInput    by remember { mutableStateOf(RetrofitClient.savedUrl(context).removeSuffix("/")) }
    var urlSaved       by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 28.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Spacer(Modifier.height(48.dp))

        // ── App icon ──────────────────────────────────────────────
        Surface(
            shape    = RoundedCornerShape(24.dp),
            color    = MaterialTheme.colorScheme.primaryContainer,
            modifier = Modifier.size(96.dp)
        ) {
            Box(contentAlignment = Alignment.Center) {
                Icon(
                    imageVector       = Icons.Default.Assignment,
                    contentDescription = null,
                    modifier          = Modifier.size(52.dp),
                    tint              = MaterialTheme.colorScheme.onPrimaryContainer
                )
            }
        }

        Spacer(Modifier.height(24.dp))

        Text(
            text       = "Smart Dispatch System",
            style      = MaterialTheme.typography.headlineMedium,
            fontWeight = FontWeight.Bold,
            color      = MaterialTheme.colorScheme.primary
        )
        Text(
            text      = "FYP Smart Monitoring & Dispatch",
            style     = MaterialTheme.typography.bodyMedium,
            color     = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )

        Spacer(Modifier.height(40.dp))

        // ── Staff selection ───────────────────────────────────────
        Card(
            modifier  = Modifier.fillMaxWidth(),
            shape     = RoundedCornerShape(16.dp),
            elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)
        ) {
            Column(Modifier.padding(20.dp)) {
                Text(
                    "Select Staff Identity",
                    style      = MaterialTheme.typography.titleSmall,
                    color      = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontWeight = FontWeight.Medium
                )
                Spacer(Modifier.height(12.dp))
                Row(
                    modifier              = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    listOf(1, 2, 3).forEach { id ->
                        FilterChip(
                            modifier    = Modifier.weight(1f),
                            selected    = selectedId == id,
                            onClick     = { selectedId = id; errorMsg = null },
                            label       = {
                                Text(
                                    "Staff $id",
                                    modifier  = Modifier.fillMaxWidth(),
                                    textAlign = TextAlign.Center
                                )
                            },
                            leadingIcon = if (selectedId == id) {
                                { Icon(Icons.Default.Person, null, Modifier.size(16.dp)) }
                            } else null
                        )
                    }
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        // ── Error message ─────────────────────────────────────────
        AnimatedVisibility(visible = errorMsg != null) {
            Card(
                modifier = Modifier.fillMaxWidth(),
                colors   = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.errorContainer
                ),
                shape = RoundedCornerShape(12.dp)
            ) {
                Row(
                    Modifier.padding(12.dp),
                    verticalAlignment     = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Icon(
                        Icons.Default.ErrorOutline, null,
                        tint     = MaterialTheme.colorScheme.onErrorContainer,
                        modifier = Modifier.size(18.dp)
                    )
                    Text(
                        errorMsg ?: "",
                        color = MaterialTheme.colorScheme.onErrorContainer,
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            }
        }

        Spacer(Modifier.height(12.dp))

        // ── Login button ──────────────────────────────────────────
        Button(
            onClick = {
                loading  = true
                errorMsg = null
                keyboardCtrl?.hide()
                scope.launch {
                    try {
                        val res = withContext(Dispatchers.IO) {
                            RetrofitClient.api.staffToken(mapOf("staff_id" to selectedId))
                        }
                        if (res.isSuccessful) {
                            val body = res.body()
                            if (body != null) {
                                val name = body.staff?.name ?: "Staff $selectedId"
                                TokenHolder.setLogin(body.access_token, body.staff_id, name)
                                onLogin(body.staff_id, name)
                            } else errorMsg = "Invalid server response"
                        } else {
                            errorMsg = when (res.code()) {
                                404  -> "Staff #$selectedId not found. Please create staff in the admin panel first."
                                500  -> "Backend server error"
                                else -> "Login failed (${res.code()})"
                            }
                        }
                    } catch (e: Exception) {
                        errorMsg = when {
                            e.message?.contains("Unable to resolve host") == true ||
                            e.message?.contains("Failed to connect") == true ->
                                "Cannot connect to backend\nPlease check the API URL in Connection Settings"
                            e.message?.contains("timeout") == true -> "Connection timeout"
                            else -> e.message ?: "Unknown error"
                        }
                    }
                    loading = false
                }
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            enabled  = !loading,
            shape    = RoundedCornerShape(14.dp)
        ) {
            if (loading) {
                CircularProgressIndicator(
                    Modifier.size(22.dp),
                    strokeWidth = 2.5.dp,
                    color       = MaterialTheme.colorScheme.onPrimary
                )
            } else {
                Icon(Icons.Default.Login, null, Modifier.size(20.dp))
                Spacer(Modifier.width(8.dp))
                Text("Staff Login", style = MaterialTheme.typography.titleSmall)
            }
        }

        Spacer(Modifier.height(8.dp))

        // ── Connection settings toggle ────────────────────────────
        TextButton(onClick = {
            showSettings = !showSettings
            urlSaved     = false
            if (showSettings) apiUrlInput = RetrofitClient.savedUrl(context).removeSuffix("/")
        }) {
            Icon(
                if (showSettings) Icons.Default.ExpandLess else Icons.Default.Settings,
                null, Modifier.size(16.dp)
            )
            Spacer(Modifier.width(6.dp))
            Text(
                if (showSettings) "Hide Connection Settings" else "Connection Settings",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        AnimatedVisibility(visible = showSettings) {
            Card(
                modifier  = Modifier.fillMaxWidth().padding(top = 4.dp),
                shape     = RoundedCornerShape(14.dp),
                colors    = CardDefaults.cardColors(
                    containerColor = MaterialTheme.colorScheme.surfaceVariant
                ),
                elevation = CardDefaults.cardElevation(0.dp)
            ) {
                Column(Modifier.padding(16.dp)) {
                    Text(
                        "Backend API URL",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value           = apiUrlInput,
                        onValueChange   = { apiUrlInput = it; urlSaved = false },
                        modifier        = Modifier.fillMaxWidth(),
                        placeholder     = { Text("http://10.0.2.2:5001") },
                        singleLine      = true,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                        keyboardActions = KeyboardActions(onDone = { keyboardCtrl?.hide() }),
                        shape           = RoundedCornerShape(10.dp)
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "• Emulator: http://10.0.2.2:5001\n• Real device (same WiFi): http://<PC_IP>:5001",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(Modifier.height(10.dp))
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        OutlinedButton(
                            onClick  = { apiUrlInput = "http://10.0.2.2:5001"; urlSaved = false },
                            modifier = Modifier.weight(1f),
                            shape    = RoundedCornerShape(10.dp)
                        ) {
                            Text("Emulator", style = MaterialTheme.typography.bodySmall)
                        }
                        Button(
                            onClick = {
                                if (apiUrlInput.isNotBlank()) {
                                    RetrofitClient.updateUrl(context, apiUrlInput)
                                    errorMsg = null
                                    urlSaved = true
                                }
                                keyboardCtrl?.hide()
                            },
                            modifier = Modifier.weight(1f),
                            shape    = RoundedCornerShape(10.dp)
                        ) {
                            if (urlSaved) {
                                Icon(Icons.Default.Check, null, Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Saved", style = MaterialTheme.typography.bodySmall)
                            } else {
                                Text("Save", style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
            }
        }

        Spacer(Modifier.height(48.dp))
    }
}
