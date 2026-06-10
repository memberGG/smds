package com.example.mobile.service

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import com.example.mobile.api.LocationBody
import com.example.mobile.api.RetrofitClient
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext

class LocationService(private val context: Context) {

    private val fusedClient by lazy {
        LocationServices.getFusedLocationProviderClient(context)
    }

    /** Returns current (lat, lng) or null if permission denied / unavailable. */
    suspend fun getCurrentLocation(): Pair<Double, Double>? = withContext(Dispatchers.IO) {
        val hasPermission = ContextCompat.checkSelfPermission(
            context, Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasPermission) return@withContext null

        try {
            val loc = fusedClient.getCurrentLocation(
                Priority.PRIORITY_HIGH_ACCURACY,
                CancellationTokenSource().token
            ).await()
            if (loc != null) Pair(loc.latitude, loc.longitude) else null
        } catch (_: Exception) { null }
    }

    /** Reports lat/lng to the backend. Returns true on success. */
    suspend fun reportLocation(staffId: Int, lat: Double, lng: Double): Boolean =
        withContext(Dispatchers.IO) {
            try {
                RetrofitClient.api.updateLocation(staffId, LocationBody(lat, lng)).isSuccessful
            } catch (_: Exception) { false }
        }
}
