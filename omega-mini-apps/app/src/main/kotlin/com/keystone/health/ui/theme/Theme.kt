package com.keystone.health.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext

private val LightAuditColors = lightColorScheme(
    primary = Color(0xFF0F5C6E),
    onPrimary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFDCEEF2),
    onSecondaryContainer = Color(0xFF072B34),
    surfaceContainerLow = Color(0xFFF6F8F9),
)

private val DarkAuditColors = darkColorScheme(
    primary = Color(0xFF7FD0E2),
    onPrimary = Color(0xFF003642),
    secondaryContainer = Color(0xFF1B4550),
    onSecondaryContainer = Color(0xFFDCEEF2),
    surfaceContainerLow = Color(0xFF111618),
)

@Composable
fun KeystoneHealthTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    dynamicColor: Boolean = true,
    content: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val colorScheme = when {
        dynamicColor && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            if (darkTheme) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        darkTheme -> DarkAuditColors
        else -> LightAuditColors
    }

    MaterialTheme(
        colorScheme = colorScheme,
        content = content,
    )
}
