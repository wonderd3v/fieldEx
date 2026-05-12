package com.fieldex.mercaderista.ui.screens.visitdetail

import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.fieldex.mercaderista.data.api.dto.TaskPhoto
import com.fieldex.mercaderista.ui.components.AuthedImage
import com.fieldex.mercaderista.ui.theme.*
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File

private fun buildPhotoPart(context: Context, uri: Uri): MultipartBody.Part? {
    val mimeType = context.contentResolver.getType(uri) ?: "image/jpeg"
    val ext = mimeType.substringAfter('/', "jpg")
    val bytes = context.contentResolver.openInputStream(uri)?.readBytes() ?: return null
    val body = bytes.toRequestBody(mimeType.toMediaTypeOrNull())
    return MultipartBody.Part.createFormData("file", "photo.$ext", body)
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun PhotoCapture(
    taskId: Int,
    photos: List<TaskPhoto>,
    minPhotos: Int?,
    disabled: Boolean,
    uploading: Boolean,
    onUpload: (MultipartBody.Part) -> Unit,
    onDelete: (Int) -> Unit,
) {
    val context = LocalContext.current
    var pendingCameraUri by remember { mutableStateOf<Uri?>(null) }
    var deleteTarget by remember { mutableStateOf<Int?>(null) }

    val cameraLauncher = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { success ->
        if (success) {
            pendingCameraUri?.let { uri ->
                buildPhotoPart(context, uri)?.let(onUpload)
                pendingCameraUri = null
            }
        }
    }

    val galleryLauncher = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        uri?.let { buildPhotoPart(context, it)?.let(onUpload) }
    }

    Column(modifier = Modifier.padding(top = 8.dp)) {
        if (photos.isNotEmpty()) {
            Row(modifier = Modifier.padding(bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                photos.forEach { photo ->
                    AuthedImage(
                        uri = photo.url,
                        modifier = Modifier
                            .size(80.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .combinedClickable(
                                onClick = {},
                                onLongClick = { if (!disabled) deleteTarget = photo.id },
                            ),
                    )
                }
            }
        }

        if (minPhotos != null) {
            Text(
                "${photos.size}/$minPhotos foto${if (minPhotos != 1) "s" else ""} requerida${if (minPhotos != 1) "s" else ""}",
                fontSize = 12.sp,
                color = Gray400,
                modifier = Modifier.padding(bottom = 8.dp),
            )
        }

        if (!disabled) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedButton(
                    onClick = {
                        val file = File(context.cacheDir.resolve("photos").also { it.mkdirs() }, "photo_${taskId}_${System.currentTimeMillis()}.jpg")
                        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
                        pendingCameraUri = uri
                        cameraLauncher.launch(uri)
                    },
                    enabled = !uploading,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Indigo600),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Indigo200),
                    modifier = Modifier.weight(1f),
                ) {
                    if (uploading) CircularProgressIndicator(color = Indigo600, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                    else Text("Tomar foto", fontSize = 14.sp)
                }

                OutlinedButton(
                    onClick = { galleryLauncher.launch("image/*") },
                    enabled = !uploading,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Gray600),
                    border = androidx.compose.foundation.BorderStroke(1.dp, Gray200),
                    modifier = Modifier.weight(1f),
                ) {
                    if (uploading) CircularProgressIndicator(color = Gray600, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                    else Text("Galería", fontSize = 14.sp)
                }
            }
        }
    }

    if (deleteTarget != null) {
        AlertDialog(
            onDismissRequest = { deleteTarget = null },
            title = { Text("Eliminar foto") },
            text = { Text("¿Eliminar esta foto?") },
            confirmButton = {
                TextButton(onClick = {
                    deleteTarget?.let(onDelete)
                    deleteTarget = null
                }) { Text("Eliminar", color = Red600) }
            },
            dismissButton = {
                TextButton(onClick = { deleteTarget = null }) { Text("Cancelar") }
            },
        )
    }
}
