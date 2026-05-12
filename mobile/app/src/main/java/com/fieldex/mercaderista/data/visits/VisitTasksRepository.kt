package com.fieldex.mercaderista.data.visits

import android.net.Uri
import com.fieldex.mercaderista.BuildConfig
import com.fieldex.mercaderista.data.api.FieldExApi
import com.fieldex.mercaderista.data.api.dto.CompleteTaskPayload
import com.fieldex.mercaderista.data.api.dto.TaskPhoto
import com.fieldex.mercaderista.data.api.dto.VisitTask
import okhttp3.MultipartBody
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class VisitTasksRepository @Inject constructor(private val api: FieldExApi) {

    private val apiOrigin: String = run {
        val uri = Uri.parse(BuildConfig.API_BASE_URL)
        buildString {
            append(uri.scheme); append("://"); append(uri.host)
            if (uri.port != -1) append(":${uri.port}")
        }
    }

    private fun resolvePhotoUrl(url: String) =
        if (url.startsWith("/")) "$apiOrigin$url" else url

    suspend fun listTasks(visitId: Int): List<VisitTask> =
        api.listVisitTasks(visitId).map { task ->
            task.copy(photos = task.photos.map { p -> p.copy(url = resolvePhotoUrl(p.url)) })
        }

    suspend fun completeTask(taskId: Int, payload: CompleteTaskPayload): VisitTask =
        api.completeTask(taskId, payload)

    suspend fun uploadPhoto(taskId: Int, part: MultipartBody.Part): TaskPhoto =
        api.uploadPhoto(taskId, part)

    suspend fun deletePhoto(photoId: Int) = api.deletePhoto(photoId)
}
