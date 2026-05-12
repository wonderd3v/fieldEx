package com.fieldex.mercaderista.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColors = lightColorScheme(
    primary            = Indigo600,
    onPrimary          = Color.White,
    primaryContainer   = Indigo50,
    onPrimaryContainer = Indigo600,
    background         = Gray50,
    surface            = Color.White,
    onBackground       = Gray900,
    onSurface          = Gray900,
    error              = Red600,
    onError            = Color.White,
    outline            = Gray200,
    outlineVariant     = Gray100,
)

@Composable
fun FieldExTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LightColors,
        typography  = Typography,
        content     = content,
    )
}
