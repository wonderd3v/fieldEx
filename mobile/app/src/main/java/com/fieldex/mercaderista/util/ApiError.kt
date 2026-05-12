package com.fieldex.mercaderista.util

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import retrofit2.HttpException

private val json = Json { ignoreUnknownKeys = true }

fun apiErrorMessage(e: Throwable, fallback: String): String {
    if (e is HttpException) {
        try {
            val body = e.response()?.errorBody()?.string()
            if (!body.isNullOrBlank()) {
                val msg = json.parseToJsonElement(body)
                    .jsonObject["message"]
                    ?.jsonPrimitive?.content
                if (!msg.isNullOrBlank()) return msg
            }
        } catch (_: Exception) { /* fall through */ }
        return "$fallback (${e.code()})"
    }
    return e.message?.takeIf { it.isNotBlank() } ?: fallback
}
