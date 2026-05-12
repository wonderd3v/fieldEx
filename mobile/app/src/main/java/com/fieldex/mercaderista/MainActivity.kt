package com.fieldex.mercaderista

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.fieldex.mercaderista.ui.navigation.FieldExNavHost
import com.fieldex.mercaderista.ui.theme.FieldExTheme
import dagger.hilt.android.AndroidEntryPoint

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            FieldExTheme {
                FieldExNavHost()
            }
        }
    }
}
