package com.fieldex.mercaderista.ui.screens.visitdetail

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fieldex.mercaderista.data.api.dto.CompleteTaskPayload
import com.fieldex.mercaderista.data.api.dto.VisitTask
import com.fieldex.mercaderista.ui.components.ButtonVariant
import com.fieldex.mercaderista.ui.components.PrimaryButton
import com.fieldex.mercaderista.ui.components.StatusPill
import com.fieldex.mercaderista.ui.theme.*
import okhttp3.MultipartBody

@Composable
fun TaskRow(
    task: VisitTask,
    canComplete: Boolean,
    locked: Boolean,
    uploading: Boolean,
    onComplete: (CompleteTaskPayload) -> Unit,
    onUploadPhoto: (MultipartBody.Part) -> Unit,
    onDeletePhoto: (Int) -> Unit,
) {
    val isActionable = canComplete && task.status != "Approved"
    val isDone = task.status == "Completed" || task.status == "Approved"

    var numVal by remember(task.id) { mutableStateOf(task.completedNumericValue?.toString() ?: "") }
    var textVal by remember(task.id) { mutableStateOf(task.completedTextValue ?: "") }
    var boolVal by remember(task.id) { mutableStateOf(task.completedBool ?: false) }

    val canMarkComplete = when {
        task.type == "Photo" -> task.minPhotos == null || task.photos.size >= (task.minPhotos ?: 0)
        else -> true
    }

    Box(modifier = Modifier.padding(bottom = 12.dp)) {
        Surface(
            color = Color.White,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, Gray100, RoundedCornerShape(16.dp)),
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                Row(verticalAlignment = Alignment.Top) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(task.title, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, color = Gray900)
                            if (task.isRequired) {
                                Text(" *", color = Red500, fontSize = 12.sp)
                            }
                        }
                        task.description?.let {
                            Text(it, fontSize = 12.sp, color = Gray500, modifier = Modifier.padding(top = 2.dp))
                        }
                    }
                    StatusPill(task.status)
                }

                if (task.status == "Rejected" && task.reviewComment != null) {
                    Surface(
                        color = Red50,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
                    ) {
                        Text(
                            "Rechazada: ${task.reviewComment}",
                            color = Red600,
                            fontSize = 12.sp,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                        )
                    }
                }

                if (isActionable && (task.status == "Pending" || task.status == "Rejected")) {
                    Spacer(Modifier.height(12.dp))

                    when (task.type) {
                        "Checklist" -> Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text("Completado", fontSize = 14.sp, color = Gray700)
                            Switch(checked = boolVal, onCheckedChange = { boolVal = it }, colors = SwitchDefaults.colors(checkedThumbColor = Indigo600, checkedTrackColor = Indigo200))
                        }

                        "Numeric" -> Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = numVal,
                                onValueChange = { numVal = it },
                                placeholder = { Text("0", color = Gray400) },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                shape = RoundedCornerShape(12.dp),
                                colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = Gray200, focusedBorderColor = Indigo600, unfocusedContainerColor = Gray50, focusedContainerColor = Gray50),
                                modifier = Modifier.weight(1f),
                            )
                            task.numericUnit?.let { Text(it, fontSize = 14.sp, color = Gray500) }
                        }

                        "Text" -> OutlinedTextField(
                            value = textVal,
                            onValueChange = { textVal = it },
                            placeholder = { Text("Descripción...", color = Gray400) },
                            minLines = 3,
                            shape = RoundedCornerShape(12.dp),
                            colors = OutlinedTextFieldDefaults.colors(unfocusedBorderColor = Gray200, focusedBorderColor = Indigo600, unfocusedContainerColor = Gray50, focusedContainerColor = Gray50),
                            modifier = Modifier.fillMaxWidth(),
                        )

                        "Photo" -> PhotoCapture(
                            taskId = task.id,
                            photos = if (task.status == "Rejected") task.photos else emptyList(),
                            minPhotos = task.minPhotos,
                            disabled = false,
                            uploading = uploading,
                            onUpload = onUploadPhoto,
                            onDelete = onDeletePhoto,
                        )
                    }

                    if (task.type != "Photo" || canMarkComplete) {
                        Spacer(Modifier.height(12.dp))
                        PrimaryButton(
                            label = "Marcar completada",
                            onClick = {
                                val payload = when (task.type) {
                                    "Checklist" -> CompleteTaskPayload(completedBool = boolVal)
                                    "Numeric"   -> CompleteTaskPayload(numericValue = numVal.toDoubleOrNull() ?: 0.0)
                                    "Text"      -> CompleteTaskPayload(textValue = textVal)
                                    else        -> CompleteTaskPayload()
                                }
                                onComplete(payload)
                            },
                            enabled = canMarkComplete,
                        )
                    }
                }

                if (isDone && task.type == "Photo" && task.photos.isNotEmpty()) {
                    Spacer(Modifier.height(12.dp))
                    PhotoCapture(
                        taskId = task.id,
                        photos = task.photos,
                        minPhotos = task.minPhotos,
                        disabled = true,
                        uploading = false,
                        onUpload = {},
                        onDelete = {},
                    )
                }
            }
        }

        if (locked) {
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(Color.White.copy(alpha = 0.85f), RoundedCornerShape(16.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    "Completa la foto de llegada primero",
                    fontSize = 12.sp,
                    color = Gray500,
                    fontWeight = FontWeight.Medium,
                )
            }
        }
    }
}
