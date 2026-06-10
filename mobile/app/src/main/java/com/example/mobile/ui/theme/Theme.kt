package com.example.mobile.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColorScheme = lightColorScheme(
    primary             = Blue40,
    onPrimary           = Color.White,
    primaryContainer    = Blue90,
    onPrimaryContainer  = Blue10,
    secondary           = Color(0xFF535F70),
    onSecondary         = Color.White,
    secondaryContainer  = Color(0xFFD7E3F7),
    onSecondaryContainer= Color(0xFF101C2B),
    background          = Color(0xFFF5F7FF),
    surface             = Color(0xFFF5F7FF),
    surfaceVariant      = Color(0xFFDFE2EB),
    onSurfaceVariant    = Color(0xFF43474E),
    error               = Color(0xFFBA1A1A),
    errorContainer      = Color(0xFFFFDAD6),
    onErrorContainer    = Color(0xFF410002),
)

private val DarkColorScheme = darkColorScheme(
    primary             = Blue80,
    onPrimary           = Blue20,
    primaryContainer    = Blue30,
    onPrimaryContainer  = Blue90,
    secondary           = Color(0xFFBBC7DB),
    onSecondary         = Color(0xFF253040),
    secondaryContainer  = Color(0xFF3B4858),
    onSecondaryContainer= Color(0xFFD7E3F7),
    background          = Color(0xFF1A1C1E),
    surface             = Color(0xFF1A1C1E),
    surfaceVariant      = Color(0xFF43474E),
    onSurfaceVariant    = Color(0xFFC3C7CF),
)

@Composable
fun MobileTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme,
        typography  = Typography,
        content     = content
    )
}
