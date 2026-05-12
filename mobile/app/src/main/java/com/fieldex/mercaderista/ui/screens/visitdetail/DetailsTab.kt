package com.fieldex.mercaderista.ui.screens.visitdetail

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Divider
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fieldex.mercaderista.data.api.dto.Visit
import com.fieldex.mercaderista.ui.components.ButtonVariant
import com.fieldex.mercaderista.ui.components.PrimaryButton
import com.fieldex.mercaderista.ui.theme.*
import com.fieldex.mercaderista.util.formatTime

@Composable
fun DetailsTab(
    visit: Visit,
    checkingIn: Boolean,
    checkingOut: Boolean,
    onCheckIn: () -> Unit,
    onCheckOut: (String) -> Unit,
) {
    var notes by remember { mutableStateOf("") }

    Column(modifier = Modifier.padding(horizontal = 16.dp)) {
        Surface(
            color = Color.White,
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, Gray100, RoundedCornerShape(16.dp)),
        ) {
            Column(modifier = Modifier.padding(16.dp)) {
                DetailRow("Fecha planificada", visit.plannedDate)
                formatTime(visit.checkInAt)?.let { DetailRow("Check-in", it) }
                formatTime(visit.checkOutAt)?.let { DetailRow("Check-out", it) }
                visit.notes?.let { DetailRow("Notas", it) }
                visit.score?.let { DetailRow("Score Tienda Perfecta", "$it/100") }
            }
        }

        Spacer(Modifier.height(16.dp))

        when (visit.status) {
            "Scheduled" -> PrimaryButton(
                label = "Hacer check-in",
                onClick = onCheckIn,
                loading = checkingIn,
            )
            "InProgress" -> {
                Text("Notas de cierre (opcional)", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = Gray600)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    placeholder = { Text("Observaciones de la visita...", color = Gray400) },
                    minLines = 3,
                    enabled = !checkingOut,
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        unfocusedBorderColor = Gray200,
                        focusedBorderColor = Indigo600,
                        unfocusedContainerColor = Color.White,
                        focusedContainerColor = Color.White,
                    ),
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(12.dp))
                PrimaryButton(
                    label = "Hacer check-out",
                    onClick = { onCheckOut(notes) },
                    loading = checkingOut,
                    variant = ButtonVariant.Success,
                )
            }
        }
    }
}

@Composable
private fun DetailRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, fontSize = 14.sp, color = Gray500)
        Text(value, fontSize = 14.sp, color = Gray900, fontWeight = FontWeight.Medium)
    }
    HorizontalDivider(color = Gray50, thickness = 1.dp)
}
