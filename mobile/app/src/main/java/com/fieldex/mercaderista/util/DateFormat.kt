package com.fieldex.mercaderista.util

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

fun todayIso(): String =
    SimpleDateFormat("yyyy-MM-dd", Locale.getDefault()).format(Date())

fun todayLabel(): String {
    val sdf = SimpleDateFormat("EEEE d 'de' MMMM", Locale("es", "ES"))
    return sdf.format(Date()).replaceFirstChar { it.uppercase() }
}

fun formatTime(isoDateTime: String?): String? {
    isoDateTime ?: return null
    return try {
        val parser = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.getDefault())
        val date = parser.parse(isoDateTime.take(19)) ?: return isoDateTime
        SimpleDateFormat("HH:mm", Locale.getDefault()).format(date)
    } catch (_: Exception) {
        null
    }
}
