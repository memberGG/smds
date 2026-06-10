package com.example.mobile.data

import com.google.gson.annotations.SerializedName

data class Task(
    val id: Int,
    val title: String,
    val description: String?,
    val status: String,           // pending | assigned | in_progress | completed
    val priority: String,         // low | normal | high | urgent
    @SerializedName("staff_id")   val staffId: Int?,
    val location: Location?,
    @SerializedName("created_at") val createdAt: String?,
    @SerializedName("assigned_at") val assignedAt: String?,
)
