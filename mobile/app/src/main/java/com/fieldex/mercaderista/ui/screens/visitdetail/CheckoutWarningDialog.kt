package com.fieldex.mercaderista.ui.screens.visitdetail

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.fieldex.mercaderista.ui.components.ButtonVariant
import com.fieldex.mercaderista.ui.components.PrimaryButton
import com.fieldex.mercaderista.ui.theme.Gray600

@Composable
fun CheckoutWarningDialog(
    pendingCount: Int,
    loading: Boolean,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Tareas pendientes", fontWeight = FontWeight.Bold) },
        text = {
            Text(
                "Tienes $pendingCount tarea(s) requerida(s) sin completar. ¿Cerrar la visita de todas formas?",
                fontSize = 14.sp,
                color = Gray600,
            )
        },
        confirmButton = {
            PrimaryButton(
                label = "Sí, cerrar visita",
                onClick = onConfirm,
                loading = loading,
                variant = ButtonVariant.Danger,
            )
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        },
    )
}
