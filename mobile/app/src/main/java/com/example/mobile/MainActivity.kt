package com.example.mobile

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavBackStackEntry
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.example.mobile.api.RetrofitClient
import com.example.mobile.api.TokenHolder
import com.example.mobile.service.LocationService
import com.example.mobile.ui.screens.LoginScreen
import com.example.mobile.ui.screens.TaskDetailScreen
import com.example.mobile.ui.screens.TaskListScreen
import com.example.mobile.ui.theme.MobileTheme
import com.example.mobile.viewmodel.TaskViewModel
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private val prefs by lazy { getSharedPreferences("dispatch_prefs", MODE_PRIVATE) }
    private val locationService by lazy { LocationService(this) }
    private var locationJob: Job? = null

    // ── GPS permission request ────────────────────────────────────
    private val locationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val granted = permissions[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
                      permissions[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) startLocationReporting(TokenHolder.staffId)
    }

    private fun requestLocationThenReport(staffId: Int) {
        val fineGranted = ContextCompat.checkSelfPermission(
            this, Manifest.permission.ACCESS_FINE_LOCATION
        ) == android.content.pm.PackageManager.PERMISSION_GRANTED

        if (fineGranted) {
            startLocationReporting(staffId)
        } else {
            locationPermissionLauncher.launch(
                arrayOf(
                    Manifest.permission.ACCESS_FINE_LOCATION,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                )
            )
        }
    }

    private fun startLocationReporting(staffId: Int) {
        locationJob?.cancel()
        if (staffId <= 0) return
        locationJob = CoroutineScope(Dispatchers.IO).launch {
            while (isActive) {
                locationService.getCurrentLocation()?.let { (lat, lng) ->
                    locationService.reportLocation(staffId, lat, lng)
                }
                delay(30_000L)
            }
        }
    }

    // ── Activity ──────────────────────────────────────────────────
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Initialise Retrofit with persisted URL (default: 10.0.2.2:5001)
        RetrofitClient.init(this)

        enableEdgeToEdge()

        setContent {
            MobileTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color    = MaterialTheme.colorScheme.background
                ) {
                    val navController        = rememberNavController()
                    val taskViewModel: TaskViewModel = viewModel()

                    NavHost(
                        navController  = navController,
                        startDestination = "login"
                    ) {
                        // ── Login ────────────────────────────────────────
                        composable("login") {
                            LoginScreen(onLogin = { staffId, staffName ->
                                prefs.edit {
                                    putInt("staff_id",    staffId)
                                    putString("staff_name", staffName)
                                }
                                requestLocationThenReport(staffId)
                                navController.navigate("tasks") {
                                    popUpTo("login") { inclusive = true }
                                }
                            })
                        }

                        // ── Task list ────────────────────────────────────
                        composable("tasks") {
                            val staffId   = prefs.getInt("staff_id", TokenHolder.staffId)
                            val staffName = prefs.getString("staff_name", TokenHolder.staffName)
                                           ?: "Staff #$staffId"
                            TaskListScreen(
                                staffId     = staffId,
                                staffName   = staffName,
                                viewModel   = taskViewModel,
                                onTaskClick = { navController.navigate("task/$it") },
                                onLogout    = {
                                    prefs.edit {
                                        remove("staff_id")
                                        remove("staff_name")
                                    }
                                    locationJob?.cancel()
                                    TokenHolder.clear()
                                    navController.navigate("login") {
                                        popUpTo("tasks") { inclusive = true }
                                    }
                                }
                            )
                        }

                        // ── Task detail ──────────────────────────────────
                        composable("task/{taskId}") { back: NavBackStackEntry ->
                            val taskId  = back.arguments?.getString("taskId")?.toIntOrNull() ?: 0
                            val staffId = prefs.getInt("staff_id", TokenHolder.staffId)
                            TaskDetailScreen(
                                taskId    = taskId,
                                staffId   = staffId,
                                viewModel = taskViewModel,
                                onBack    = { navController.popBackStack() }
                            )
                        }
                    }
                }
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        locationJob?.cancel()
    }
}
