package com.example.mobile.api

import com.example.mobile.data.Staff
import com.example.mobile.data.Task
import retrofit2.Response
import retrofit2.http.*

interface ApiService {

    /** Staff login: POST { staff_id: Int } → token + staff info */
    @POST("api/auth/staff-token")
    suspend fun staffToken(@Body body: Map<String, Int>): Response<StaffTokenResponse>

    /** Get task list (filterable by staff_id) */
    @GET("api/events/tasks")
    suspend fun getTasks(@Query("staff_id") staffId: Int? = null): Response<List<Task>>

    /** Get a single task by ID */
    @GET("api/events/tasks/{id}")
    suspend fun getTask(@Path("id") taskId: Int): Response<Task>

    /** Update task status */
    @PUT("api/events/tasks/{id}")
    suspend fun updateTaskStatus(
        @Path("id")  taskId: Int,
        @Body        body: Map<String, String>
    ): Response<Task>

    /** Report GPS location */
    @POST("api/staff/{id}/location")
    suspend fun updateLocation(
        @Path("id")  staffId: Int,
        @Body        body: LocationBody
    ): Response<Unit>
}

// ── Response models ──────────────────────────────────────────────

data class StaffTokenResponse(
    val message: String,
    val access_token: String,
    val staff_id: Int,
    val staff: StaffInfo?
)

data class StaffInfo(
    val id: Int,
    val name: String,
    val employee_id: String?,
    val phone: String?,
    val status: String
)

data class LocationBody(
    val lat: Double,
    val lng: Double,
    val accuracy: Double? = null
)
