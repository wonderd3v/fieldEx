package com.fieldex.mercaderista.data.visits

import com.fieldex.mercaderista.data.api.FieldExApi
import com.fieldex.mercaderista.data.api.dto.GeoPayload
import com.fieldex.mercaderista.data.api.dto.Visit
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class VisitsRepository @Inject constructor(private val api: FieldExApi) {

    suspend fun listVisits(date: String): List<Visit> = api.listVisits(date)

    suspend fun checkIn(visitId: Int, lat: Double, lng: Double) =
        api.checkIn(visitId, GeoPayload(lat, lng))

    suspend fun checkOut(visitId: Int, lat: Double, lng: Double, notes: String?) =
        api.checkOut(visitId, GeoPayload(lat, lng, notes?.takeIf { it.isNotBlank() }))
}
