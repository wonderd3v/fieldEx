package com.fieldex.mercaderista.ui.components

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.fieldex.mercaderista.ui.theme.*

enum class ButtonVariant { Primary, Danger, Success, Ghost }

@Composable
fun PrimaryButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    loading: Boolean = false,
    enabled: Boolean = true,
    variant: ButtonVariant = ButtonVariant.Primary,
) {
    val containerColor = when (variant) {
        ButtonVariant.Primary -> Indigo600
        ButtonVariant.Danger  -> Red500
        ButtonVariant.Success -> Green600
        ButtonVariant.Ghost   -> Gray100
    }
    val contentColor = when (variant) {
        ButtonVariant.Ghost -> Gray700
        else                -> Color.White
    }
    Button(
        onClick = onClick,
        enabled = enabled && !loading,
        shape = RoundedCornerShape(12.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor         = containerColor,
            contentColor           = contentColor,
            disabledContainerColor = containerColor.copy(alpha = 0.5f),
            disabledContentColor   = contentColor.copy(alpha = 0.5f),
        ),
        modifier = modifier.fillMaxWidth().height(56.dp),
    ) {
        if (loading) {
            CircularProgressIndicator(color = contentColor, strokeWidth = 2.dp)
        } else {
            Text(label, fontSize = 16.sp)
        }
    }
}
