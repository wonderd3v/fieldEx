package com.fieldex.mercaderista.data.api

import com.fieldex.mercaderista.data.api.dto.*
import okhttp3.MultipartBody
import retrofit2.http.*

interface FieldExApi {

    @POST("auth/login")
    suspend fun login(@Body req: LoginRequest): LoginResponse

    @GET("visits")
    suspend fun listVisits(@Query("date") date: String): List<Visit>

    @POST("visits/{id}/checkin")
    suspend fun checkIn(@Path("id") id: Int, @Body geo: GeoPayload)

    @POST("visits/{id}/checkout")
    suspend fun checkOut(@Path("id") id: Int, @Body geo: GeoPayload)

    @GET("visits/{visitId}/tasks")
    suspend fun listVisitTasks(@Path("visitId") visitId: Int): List<VisitTask>

    @POST("visit-tasks/{taskId}/complete")
    suspend fun completeTask(
        @Path("taskId") taskId: Int,
        @Body payload: CompleteTaskPayload,
    ): VisitTask

    @Multipart
    @POST("visit-tasks/{taskId}/photos")
    suspend fun uploadPhoto(
        @Path("taskId") taskId: Int,
        @Part file: MultipartBody.Part,
    ): TaskPhoto

    @DELETE("task-photos/{photoId}")
    suspend fun deletePhoto(@Path("photoId") photoId: Int)
}
