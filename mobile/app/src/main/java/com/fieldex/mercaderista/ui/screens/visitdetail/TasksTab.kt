package com.fieldex.mercaderista.ui.screens.visitdetail

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fieldex.mercaderista.data.api.dto.CompleteTaskPayload
import com.fieldex.mercaderista.data.api.dto.VisitTask
import com.fieldex.mercaderista.ui.theme.Gray400
import com.fieldex.mercaderista.ui.theme.Gray500
import okhttp3.MultipartBody

@Composable
fun TasksTab(
    tasks: List<VisitTask>,
    canComplete: Boolean,
    uploading: Boolean,
    onComplete: (taskId: Int, payload: CompleteTaskPayload) -> Unit,
    onUploadPhoto: (taskId: Int, part: MultipartBody.Part) -> Unit,
    onDeletePhoto: (photoId: Int) -> Unit,
) {
    if (tasks.isEmpty()) {
        Box(modifier = Modifier.fillMaxWidth().padding(top = 80.dp), contentAlignment = Alignment.Center) {
            Text("No hay tareas para esta visita.", fontSize = 14.sp, color = Gray400)
        }
        return
    }

    val required = tasks.filter { it.isRequired }
    val done = required.filter { it.status == "Completed" || it.status == "Approved" }
    val arrivalPending = tasks.any { it.isSystemTask && it.status == "Pending" }

    Column(modifier = Modifier.padding(horizontal = 16.dp)) {
        Text(
            "${done.size}/${required.size} tarea${if (required.size != 1) "s" else ""} requerida${if (required.size != 1) "s" else ""} completada${if (done.size != 1) "s" else ""}",
            fontSize = 12.sp,
            color = Gray500,
            modifier = Modifier.padding(bottom = 12.dp),
        )
        tasks.forEach { task ->
            TaskRow(
                task = task,
                canComplete = canComplete,
                locked = !task.isSystemTask && arrivalPending,
                uploading = uploading,
                onComplete = { payload -> onComplete(task.id, payload) },
                onUploadPhoto = { part -> onUploadPhoto(task.id, part) },
                onDeletePhoto = onDeletePhoto,
            )
        }
    }
}
