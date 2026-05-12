package com.fieldex.mercaderista.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fieldex.mercaderista.ui.theme.*

private data class PillStyle(val label: String, val bg: Color, val text: Color)

private val STATUS_MAP = mapOf(
    "Scheduled"  to PillStyle("Programada",  Gray100,   Gray600  ),
    "InProgress" to PillStyle("En progreso", Blue100,   Blue700  ),
    "Completed"  to PillStyle("Completada",  Green100,  Green700 ),
    "Justified"  to PillStyle("Justificada", Yellow100, Yellow700),
    "Missed"     to PillStyle("No cumplida", Red100,    Red700   ),
    "Cancelled"  to PillStyle("Cancelada",   Gray100,   Gray500  ),
    "Pending"    to PillStyle("Pendiente",   Gray100,   Gray600  ),
    "Approved"   to PillStyle("Aprobada",    Green100,  Green700 ),
    "Rejected"   to PillStyle("Rechazada",   Red100,    Red700   ),
)

@Composable
fun StatusPill(status: String, large: Boolean = false) {
    val style = STATUS_MAP[status] ?: PillStyle(status, Gray100, Gray600)
    Text(
        text = style.label,
        fontSize = if (large) 14.sp else 12.sp,
        color = style.text,
        modifier = Modifier
            .background(style.bg, RoundedCornerShape(50))
            .padding(
                horizontal = if (large) 12.dp else 8.dp,
                vertical   = if (large) 4.dp  else 2.dp,
            ),
    )
}
