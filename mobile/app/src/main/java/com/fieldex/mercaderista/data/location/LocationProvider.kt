package com.fieldex.mercaderista.data.location

import android.annotation.SuppressLint
import android.content.Context
import android.location.LocationManager
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.tasks.CancellationTokenSource
import dagger.hilt.android.qualifiers.ApplicationContext
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import javax.inject.Inject
import javax.inject.Singleton
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

data class LatLng(val latitude: Double, val longitude: Double)

@Singleton
class LocationProvider @Inject constructor(@ApplicationContext private val context: Context) {

    private val client = LocationServices.getFusedLocationProviderClient(context)

    @SuppressLint("MissingPermission")
    suspend fun getCurrent(fineGranted: Boolean = true): LatLng {
        val priority = if (fineGranted) Priority.PRIORITY_HIGH_ACCURACY
                       else Priority.PRIORITY_BALANCED_POWER_ACCURACY

        // Attempt 1 — getCurrentLocation with 10-second timeout
        val result = withTimeoutOrNull(10_000L) {
            suspendCancellableCoroutine { cont ->
                val cts = CancellationTokenSource()
                cont.invokeOnCancellation { cts.cancel() }
                client.getCurrentLocation(priority, cts.token)
                    .addOnSuccessListener { loc -> cont.resume(loc) }
                    .addOnFailureListener { cont.resumeWithException(it) }
            }
        }
        if (result != null) return LatLng(result.latitude, result.longitude)

        // Attempt 2 — FusedLocation.lastLocation
        val last = suspendCancellableCoroutine<android.location.Location?> { cont ->
            client.lastLocation
                .addOnSuccessListener { cont.resume(it) }
                .addOnFailureListener { cont.resume(null) }
        }
        if (last != null) return LatLng(last.latitude, last.longitude)

        // Attempt 3 — LocationManager (works on emulators without Play Services)
        val lm = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
        for (provider in listOf(
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER,
        )) {
            try {
                lm.getLastKnownLocation(provider)?.let { return LatLng(it.latitude, it.longitude) }
            } catch (_: Exception) { }
        }

        throw Exception("No se pudo obtener la ubicación. Verifica que el GPS esté activo.")
    }
}
