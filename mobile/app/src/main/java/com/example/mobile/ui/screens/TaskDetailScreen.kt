package com.example.mobile.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.mobile.api.RetrofitClient
import com.example.mobile.data.Task
import com.example.mobile.viewmodel.TaskViewModel
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TaskDetailScreen(
    taskId:    Int,
    staffId:   Int,
    viewModel: TaskViewModel,
    onBack:    () -> Unit
) {
    val context      = LocalContext.current
    var task         by remember { mutableStateOf<Task?>(null) }
    var loading      by remember { mutableStateOf(true) }
    var actionBusy   by remember { mutableStateOf(false) }
    var errorMsg     by remember { mutableStateOf<String?>(null) }
    val scope        = rememberCoroutineScope()

    LaunchedEffect(taskId) {
        loading = true
        try {
            val r = RetrofitClient.api.getTask(taskId)
            task  = r.body()
        } catch (e: Exception) {
            errorMsg = e.message
        }
        loading = false
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Task Details", fontWeight = FontWeight.SemiBold) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor    = MaterialTheme.colorScheme.primaryContainer,
                    titleContentColor = MaterialTheme.colorScheme.onPrimaryContainer,
                    navigationIconContentColor = MaterialTheme.colorScheme.onPrimaryContainer
                )
            )
        }
    ) { padding ->
        Box(Modifier.padding(padding).fillMaxSize()) {
            when {
                loading -> CircularProgressIndicator(Modifier.align(Alignment.Center))

                task == null -> {
                    Column(
                        Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(
                            Icons.Default.ErrorOutline, null, Modifier.size(48.dp),
                            tint = MaterialTheme.colorScheme.error
                        )
                        Spacer(Modifier.height(12.dp))
                        Text(
                            errorMsg ?: "Task not found",
                            color = MaterialTheme.colorScheme.error
                        )
                        Spacer(Modifier.height(12.dp))
                        Button(onClick = onBack) { Text("Back") }
                    }
                }

                else -> {
                    val t = task!!
                    Column(
                        Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        // ── Title card ──────────────────────────────────────
                        Card(
                            shape     = RoundedCornerShape(14.dp),
                            elevation = CardDefaults.cardElevation(1.dp),
                            colors    = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.surface
                            )
                        ) {
                            Column(Modifier.padding(16.dp)) {
                                Row(
                                    Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment     = Alignment.Top
                                ) {
                                    Text(
                                        t.title,
                                        style      = MaterialTheme.typography.headlineSmall,
                                        fontWeight = FontWeight.Bold,
                                        modifier   = Modifier.weight(1f)
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    PriorityBadge(t.priority)
                                }
                                t.description?.takeIf { it.isNotBlank() }?.let {
                                    Spacer(Modifier.height(8.dp))
                                    Text(
                                        it,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }

                        // ── Status progress ─────────────────────────────────
                        Card(
                            shape     = RoundedCornerShape(14.dp),
                            elevation = CardDefaults.cardElevation(1.dp),
                            colors    = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.surface
                            )
                        ) {
                            Column(Modifier.padding(16.dp)) {
                                SectionTitle("Task Status")
                                Spacer(Modifier.height(10.dp))
                                StatusProgressRow(t.status)
                            }
                        }

                        // ── Info card ───────────────────────────────────────
                        Card(
                            shape     = RoundedCornerShape(14.dp),
                            elevation = CardDefaults.cardElevation(1.dp),
                            colors    = CardDefaults.cardColors(
                                containerColor = MaterialTheme.colorScheme.surface
                            )
                        ) {
                            Column(Modifier.padding(16.dp)) {
                                SectionTitle("Task Information")
                                Spacer(Modifier.height(8.dp))
                                InfoRow(Icons.Default.Tag, "Task ID", "#${t.id}")
                                t.location?.let {
                                    InfoRow(
                                        Icons.Default.LocationOn, "Location",
                                        "%.5f, %.5f".format(it.lat, it.lng)
                                    )
                                }
                                t.createdAt?.let {
                                    InfoRow(Icons.Default.Schedule, "Created", it.take(19).replace("T", " "))
                                }
                                t.assignedAt?.let {
                                    InfoRow(Icons.Default.PersonAdd, "Assigned", it.take(19).replace("T", " "))
                                }
                            }
                        }

                        // ── Navigation card ─────────────────────────────────
                        t.location?.let { loc ->
                            Card(
                                shape     = RoundedCornerShape(14.dp),
                                elevation = CardDefaults.cardElevation(1.dp),
                                colors    = CardDefaults.cardColors(
                                    containerColor = MaterialTheme.colorScheme.surface
                                )
                            ) {
                                Column(Modifier.padding(16.dp)) {
                                    SectionTitle("Navigation")
                                    Spacer(Modifier.height(10.dp))

                                    // Coordinate display
                                    Row(
                                        Modifier
                                            .fillMaxWidth()
                                            .padding(bottom = 12.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(
                                            Icons.Default.LocationOn, null,
                                            Modifier.size(20.dp),
                                            tint = Color(0xFFD32F2F)
                                        )
                                        Spacer(Modifier.width(6.dp))
                                        Text(
                                            "%.5f, %.5f".format(loc.lat, loc.lng),
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }

                                    // Google Maps Navigation button
                                    Button(
                                        onClick = {
                                            val uri = Uri.parse(
                                                "google.navigation:q=${loc.lat},${loc.lng}&mode=d"
                                            )
                                            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                                                setPackage("com.google.android.apps.maps")
                                            }
                                            // Fallback: if Google Maps not installed, use geo URI
                                            val fallback = Intent(
                                                Intent.ACTION_VIEW,
                                                Uri.parse("geo:${loc.lat},${loc.lng}?q=${loc.lat},${loc.lng}(${t.title})")
                                            )
                                            try {
                                                context.startActivity(intent)
                                            } catch (e: Exception) {
                                                context.startActivity(fallback)
                                            }
                                        },
                                        modifier = Modifier.fillMaxWidth().height(50.dp),
                                        shape    = RoundedCornerShape(12.dp),
                                        colors   = ButtonDefaults.buttonColors(
                                            containerColor = Color(0xFF1976D2)
                                        )
                                    ) {
                                        Icon(Icons.Default.Navigation, null, Modifier.size(20.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text("Navigate with Google Maps", fontWeight = FontWeight.SemiBold)
                                    }

                                    Spacer(Modifier.height(8.dp))

                                    // View on map button (no navigation, just open location)
                                    OutlinedButton(
                                        onClick = {
                                            val uri = Uri.parse(
                                                "geo:${loc.lat},${loc.lng}?q=${loc.lat},${loc.lng}(${t.title})"
                                            )
                                            context.startActivity(
                                                Intent(Intent.ACTION_VIEW, uri)
                                            )
                                        },
                                        modifier = Modifier.fillMaxWidth().height(46.dp),
                                        shape    = RoundedCornerShape(12.dp)
                                    ) {
                                        Icon(Icons.Default.Map, null, Modifier.size(18.dp))
                                        Spacer(Modifier.width(8.dp))
                                        Text("View Location on Map")
                                    }
                                }
                            }
                        }

                        // ── Action card ─────────────────────────────────────
                        if (t.status != "completed" && t.status != "cancelled") {
                            Card(
                                shape     = RoundedCornerShape(14.dp),
                                elevation = CardDefaults.cardElevation(1.dp),
                                colors    = CardDefaults.cardColors(
                                    containerColor = MaterialTheme.colorScheme.surface
                                )
                            ) {
                                Column(Modifier.padding(16.dp)) {
                                    SectionTitle("Actions")
                                    Spacer(Modifier.height(12.dp))

                                    // pending / assigned → start
                                    if (t.status == "pending" || t.status == "assigned") {
                                        ActionButton(
                                            label    = "Start Task",
                                            icon     = Icons.Default.PlayArrow,
                                            color    = statusColor("in_progress"),
                                            busy     = actionBusy,
                                            onClick  = {
                                                actionBusy = true
                                                scope.launch {
                                                    viewModel.updateStatus(taskId, "in_progress")
                                                    task = t.copy(status = "in_progress")
                                                    actionBusy = false
                                                }
                                            }
                                        )
                                    }
                                    // in_progress → complete
                                    if (t.status == "in_progress") {
                                        ActionButton(
                                            label    = "Complete Task",
                                            icon     = Icons.Default.CheckCircle,
                                            color    = statusColor("completed"),
                                            busy     = actionBusy,
                                            onClick  = {
                                                actionBusy = true
                                                scope.launch {
                                                    viewModel.updateStatus(taskId, "completed")
                                                    task = t.copy(status = "completed")
                                                    actionBusy = false
                                                }
                                            }
                                        )
                                    }
                                }
                            }
                        } else if (t.status == "completed") {
                            // Completed banner
                            Card(
                                shape  = RoundedCornerShape(14.dp),
                                colors = CardDefaults.cardColors(
                                    containerColor = statusColor("completed").copy(alpha = 0.08f)
                                )
                            ) {
                                Row(
                                    Modifier.fillMaxWidth().padding(16.dp),
                                    verticalAlignment     = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        Icons.Default.CheckCircle, null, Modifier.size(24.dp),
                                        tint = statusColor("completed")
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        "Task Completed",
                                        fontWeight = FontWeight.SemiBold,
                                        color      = statusColor("completed")
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(8.dp))
                    }
                }
            }
        }
    }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

@Composable
private fun SectionTitle(text: String) = Text(
    text       = text,
    style      = MaterialTheme.typography.titleSmall,
    color      = MaterialTheme.colorScheme.onSurfaceVariant,
    fontWeight = FontWeight.SemiBold
)

@Composable
private fun InfoRow(icon: ImageVector, label: String, value: String) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Icon(icon, null, Modifier.size(18.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
        Spacer(Modifier.width(10.dp))
        Text(
            label,
            style    = MaterialTheme.typography.bodySmall,
            color    = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.width(76.dp)
        )
        Text(value, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun PriorityBadge(priority: String) {
    val color = priorityColor(priority)
    Surface(color = color.copy(alpha = 0.12f), shape = RoundedCornerShape(8.dp)) {
        Text(
            priorityLabel(priority),
            Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            style      = MaterialTheme.typography.labelMedium,
            color      = color,
            fontWeight = FontWeight.Bold
        )
    }
}

@Composable
private fun ActionButton(
    label:  String,
    icon:   ImageVector,
    color:  androidx.compose.ui.graphics.Color,
    busy:   Boolean,
    onClick: () -> Unit
) {
    Button(
        onClick  = onClick,
        modifier = Modifier.fillMaxWidth().height(50.dp),
        enabled  = !busy,
        shape    = RoundedCornerShape(12.dp),
        colors   = ButtonDefaults.buttonColors(containerColor = color)
    ) {
        if (busy) {
            CircularProgressIndicator(
                Modifier.size(20.dp), strokeWidth = 2.dp,
                color = MaterialTheme.colorScheme.onPrimary
            )
        } else {
            Icon(icon, null, Modifier.size(20.dp))
            Spacer(Modifier.width(8.dp))
            Text(label, fontWeight = FontWeight.SemiBold)
        }
    }
}

@Composable
private fun StatusProgressRow(currentStatus: String) {
    val steps  = listOf("pending", "assigned", "in_progress", "completed")
    val labels = listOf("Pending", "Assigned", "In Progress", "Completed")
    val curIdx = steps.indexOf(currentStatus).coerceAtLeast(0)

    Row(
        Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Top
    ) {
        steps.forEachIndexed { idx, step ->
            val done    = idx <= curIdx
            val current = idx == curIdx
            val dotColor = if (done) statusColor(step) else MaterialTheme.colorScheme.surfaceVariant

            Column(
                Modifier.weight(1f),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Box(Modifier.size(28.dp), contentAlignment = Alignment.Center) {
                    Surface(
                        color    = dotColor,
                        shape    = RoundedCornerShape(50),
                        modifier = Modifier.size(if (current) 24.dp else 16.dp)
                    ) {}
                    if (done && !current) {
                        Icon(
                            Icons.Default.Check, null, Modifier.size(10.dp),
                            tint = MaterialTheme.colorScheme.surface
                        )
                    }
                }
                Spacer(Modifier.height(4.dp))
                Text(
                    labels[idx],
                    style      = MaterialTheme.typography.labelSmall,
                    fontWeight = if (current) FontWeight.Bold else FontWeight.Normal,
                    color      = when {
                        current -> statusColor(step)
                        done    -> MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f)
                        else    -> MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.4f)
                    }
                )
            }

            // Connector line between dots
            if (idx < steps.size - 1) {
                Box(
                    Modifier
                        .weight(0.3f)
                        .height(2.dp)
                        .padding(top = 13.dp)
                ) {
                    Surface(
                        color    = if (idx < curIdx) statusColor(steps[idx])
                                   else MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxSize()
                    ) {}
                }
            }
        }
    }
}
