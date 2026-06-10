package com.example.mobile.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.mobile.data.Task
import com.example.mobile.ui.theme.*
import com.example.mobile.viewmodel.TaskViewModel
import kotlinx.coroutines.delay

// ── Status / Priority helpers ─────────────────────────────────────────────────

fun statusLabel(s: String) = when (s) {
    "pending"     -> "Pending"
    "assigned"    -> "Assigned"
    "in_progress" -> "In Progress"
    "completed"   -> "Completed"
    else          -> s
}

fun statusColor(s: String): Color = when (s) {
    "pending"     -> StatusPendingColor
    "assigned"    -> StatusAssignedColor
    "in_progress" -> StatusInProgressColor
    "completed"   -> StatusCompletedColor
    else          -> StatusPendingColor
}

fun priorityLabel(p: String) = when (p) {
    "low"    -> "Low"
    "normal" -> "Normal"
    "high"   -> "High"
    "urgent" -> "Urgent"
    else     -> p
}

fun priorityColor(p: String): Color = when (p) {
    "low"    -> PriorityLowColor
    "normal" -> PriorityNormalColor
    "high"   -> PriorityHighColor
    "urgent" -> PriorityUrgentColor
    else     -> PriorityNormalColor
}

// ── Screen ────────────────────────────────────────────────────────────────────

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TaskListScreen(
    staffId:     Int,
    staffName:   String,
    viewModel:   TaskViewModel,
    onTaskClick: (Int) -> Unit,
    onLogout:    () -> Unit
) {
    val tasks   by viewModel.tasks.collectAsState()
    val loading by viewModel.loading.collectAsState()
    val error   by viewModel.error.collectAsState()

    var showLogoutDialog by remember { mutableStateOf(false) }

    LaunchedEffect(staffId) { viewModel.loadTasks(staffId) }
    LaunchedEffect(staffId) {
        while (true) { delay(30_000); viewModel.refresh(staffId) }
    }

    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            icon    = { Icon(Icons.AutoMirrored.Filled.Logout, null) },
            title   = { Text("Confirm Logout") },
            text    = { Text("Logout as $staffName?") },
            confirmButton = {
                TextButton(onClick = { showLogoutDialog = false; onLogout() }) {
                    Text("Logout", color = MaterialTheme.colorScheme.error)
                }
            },
            dismissButton = {
                TextButton(onClick = { showLogoutDialog = false }) { Text("Cancel") }
            }
        )
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Column {
                        Text("My Tasks", fontWeight = FontWeight.SemiBold)
                        Text(
                            staffName,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onPrimaryContainer.copy(alpha = 0.75f)
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor    = MaterialTheme.colorScheme.primaryContainer,
                    titleContentColor = MaterialTheme.colorScheme.onPrimaryContainer
                ),
                actions = {
                    IconButton(onClick = { viewModel.refresh(staffId) }) {
                        Icon(Icons.Default.Refresh, "Refresh")
                    }
                    IconButton(onClick = { showLogoutDialog = true }) {
                        Icon(Icons.AutoMirrored.Filled.Logout, "Logout")
                    }
                }
            )
        }
    ) { padding ->
        Box(Modifier.padding(padding).fillMaxSize()) {
            when {
                loading && tasks.isEmpty() -> {
                    Column(
                        Modifier.fillMaxSize(),
                        horizontalAlignment  = Alignment.CenterHorizontally,
                        verticalArrangement  = Arrangement.Center
                    ) {
                        CircularProgressIndicator()
                        Spacer(Modifier.height(12.dp))
                        Text(
                            "Loading tasks...",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                error != null && tasks.isEmpty() -> {
                    Column(
                        Modifier.fillMaxSize().padding(24.dp),
                        horizontalAlignment  = Alignment.CenterHorizontally,
                        verticalArrangement  = Arrangement.Center
                    ) {
                        Icon(
                            Icons.Default.WifiOff, null, Modifier.size(48.dp),
                            tint = MaterialTheme.colorScheme.error
                        )
                        Spacer(Modifier.height(12.dp))
                        Text(
                            error ?: "",
                            color = MaterialTheme.colorScheme.error,
                            style = MaterialTheme.typography.bodyMedium
                        )
                        Spacer(Modifier.height(16.dp))
                        Button(onClick = { viewModel.loadTasks(staffId) }) {
                            Text("Retry")
                        }
                    }
                }

                tasks.isEmpty() -> {
                    Column(
                        Modifier.fillMaxSize(),
                        horizontalAlignment  = Alignment.CenterHorizontally,
                        verticalArrangement  = Arrangement.Center
                    ) {
                        Icon(
                            Icons.Default.CheckCircleOutline, null, Modifier.size(56.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f)
                        )
                        Spacer(Modifier.height(12.dp))
                        Text(
                            "No tasks assigned to you",
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                else -> {
                    LazyColumn(
                        Modifier.fillMaxSize(),
                        contentPadding      = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        if (error != null) {
                            item {
                                Surface(
                                    color    = MaterialTheme.colorScheme.errorContainer,
                                    shape    = RoundedCornerShape(10.dp),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Text(
                                        "⚠ Refresh failed: $error",
                                        Modifier.padding(10.dp),
                                        color = MaterialTheme.colorScheme.onErrorContainer,
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                            }
                        }
                        items(tasks, key = { it.id }) { task ->
                            TaskCard(task = task, onClick = { onTaskClick(task.id) })
                        }
                    }
                }
            }
        }
    }
}

// ── Task card ─────────────────────────────────────────────────────────────────

@Composable
fun TaskCard(task: Task, onClick: () -> Unit) {
    val sColor = statusColor(task.status)
    val pColor = priorityColor(task.priority)

    Card(
        modifier  = Modifier.fillMaxWidth().clickable(onClick = onClick),
        shape     = RoundedCornerShape(14.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
        colors    = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(Modifier.padding(16.dp)) {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment     = Alignment.Top
            ) {
                Text(
                    task.title,
                    style      = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    modifier   = Modifier.weight(1f)
                )
                Spacer(Modifier.width(8.dp))
                Surface(
                    color = pColor.copy(alpha = 0.12f),
                    shape = RoundedCornerShape(6.dp)
                ) {
                    Text(
                        priorityLabel(task.priority),
                        Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                        style      = MaterialTheme.typography.labelSmall,
                        color      = pColor,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            task.description?.takeIf { it.isNotBlank() }?.let {
                Spacer(Modifier.height(6.dp))
                Text(
                    it,
                    style    = MaterialTheme.typography.bodySmall,
                    color    = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2
                )
            }

            Spacer(Modifier.height(10.dp))

            Row(
                verticalAlignment     = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Surface(
                    color = sColor.copy(alpha = 0.12f),
                    shape = RoundedCornerShape(6.dp)
                ) {
                    Row(
                        Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            color    = sColor,
                            shape    = RoundedCornerShape(50),
                            modifier = Modifier.size(7.dp)
                        ) {}
                        Spacer(Modifier.width(5.dp))
                        Text(
                            statusLabel(task.status),
                            style      = MaterialTheme.typography.labelSmall,
                            color      = sColor,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }

                task.location?.let {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            Icons.Default.LocationOn, null, Modifier.size(14.dp),
                            tint = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            "%.4f, %.4f".format(it.lat, it.lng),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                Spacer(Modifier.weight(1f))
                Icon(
                    Icons.Default.ChevronRight, null, Modifier.size(18.dp),
                    tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f)
                )
            }
        }
    }
}
