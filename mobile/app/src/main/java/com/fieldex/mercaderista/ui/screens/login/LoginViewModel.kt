package com.fieldex.mercaderista.ui.screens.login

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.fieldex.mercaderista.data.auth.AuthRepository
import com.fieldex.mercaderista.util.apiErrorMessage
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class LoginViewModel @Inject constructor(
    private val authRepository: AuthRepository,
) : ViewModel() {

    sealed class State {
        data object Idle : State()
        data object Loading : State()
        data class Error(val message: String) : State()
    }

    private val _state = MutableStateFlow<State>(State.Idle)
    val state: StateFlow<State> = _state.asStateFlow()

    fun login(username: String, password: String) {
        if (username.isBlank() || password.isBlank()) {
            _state.value = State.Error("Ingresa usuario y contraseña.")
            return
        }
        viewModelScope.launch {
            _state.value = State.Loading
            try {
                authRepository.login(username, password)
                _state.value = State.Idle
            } catch (e: Exception) {
                _state.value = State.Error(apiErrorMessage(e, "Error al iniciar sesión."))
            }
        }
    }
}
