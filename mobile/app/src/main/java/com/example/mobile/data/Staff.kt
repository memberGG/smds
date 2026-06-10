package com.example.mobile.data

import com.google.gson.annotations.SerializedName

data class Staff(
    val id: Int,
    val name: String,
    @SerializedName("employee_id") val employeeId: String?,
    val phone: String?,
    val status: String,
    @SerializedName("current_location") val currentLocation: Location?,
)

data class Location(
    val lat: Double,
    val lng: Double,
)
