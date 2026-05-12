package com.fieldex.mercaderista.ui.navigation

import androidx.lifecycle.ViewModel
import com.fieldex.mercaderista.data.auth.AuthRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject

@HiltViewModel
class MainViewModel @Inject constructor(
    private val authRepository: AuthRepository,
) : ViewModel() {
    val tokenFlow = authRepository.tokenFlow
}
