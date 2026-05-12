package com.fieldex.mercaderista.ui.screens.visits

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fieldex.mercaderista.data.api.dto.Visit
import com.fieldex.mercaderista.ui.components.StatusPill
import com.fieldex.mercaderista.ui.theme.*
import com.fieldex.mercaderista.util.formatTime

@Composable
fun VisitCard(visit: Visit, onClick: () -> Unit) {
    Surface(
        color = androidx.compose.ui.graphics.Color.White,
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp)
            .border(1.dp, Gray100, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.Top) {
                Text(
                    visit.pdvName,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 15.sp,
                    color = Gray900,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                )
                StatusPill(visit.status)
            }
            Spacer(Modifier.height(4.dp))
            Text(
                visit.pdvAddress,
                fontSize = 13.sp,
                color = Gray500,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            val checkInTime = formatTime(visit.checkInAt)
            if (checkInTime != null) {
                Spacer(Modifier.height(4.dp))
                Text("Check-in: $checkInTime", fontSize = 12.sp, color = Indigo600, fontWeight = FontWeight.Medium)
            }
        }
    }
}
