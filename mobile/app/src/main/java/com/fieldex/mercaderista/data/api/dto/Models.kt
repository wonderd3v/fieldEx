package com.fieldex.mercaderista.data.api.dto

import kotlinx.serialization.Serializable

@Serializable
data class LoginRequest(val username: String, val password: String)

@Serializable
data class LoginResponse(
    val accessToken: String,
    val id: Int,
    val username: String,
    val name: String,
    val role: String,
)

@Serializable
data class Visit(
    val id: Int,
    val userId: Int,
    val userName: String,
    val pointOfSaleId: Int,
    val pdvName: String,
    val pdvAddress: String,
    val plannedDate: String,
    val status: String,
    val checkInAt: String? = null,
    val checkOutAt: String? = null,
    val score: Int? = null,
    val notes: String? = null,
    val itineraryId: Int? = null,
    val checkInGeoWarning: Boolean? = null,
    val checkInDistanceMeters: Double? = null,
)

@Serializable
data class TaskPhoto(
    val id: Int,
    val visitTaskId: Int,
    val url: String,
    val uploadedAt: String,
    val uploadedById: Int,
)

@Serializable
data class VisitTask(
    val id: Int,
    val visitId: Int,
    val sourceTaskId: Int? = null,
    val isSystemTask: Boolean,
    val order: Int,
    val type: String,
    val title: String,
    val description: String? = null,
    val isRequired: Boolean,
    val minPhotos: Int? = null,
    val numericUnit: String? = null,
    val status: String,
    val completedNumericValue: Double? = null,
    val completedTextValue: String? = null,
    val completedBool: Boolean? = null,
    val completedAt: String? = null,
    val reviewedById: Int? = null,
    val reviewedAt: String? = null,
    val reviewComment: String? = null,
    val photos: List<TaskPhoto> = emptyList(),
)

@Serializable
data class CompleteTaskPayload(
    val numericValue: Double? = null,
    val textValue: String? = null,
    val completedBool: Boolean? = null,
)

@Serializable
data class GeoPayload(
    val latitude: Double,
    val longitude: Double,
    val notes: String? = null,
)
