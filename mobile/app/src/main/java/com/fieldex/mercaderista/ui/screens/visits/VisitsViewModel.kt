package com.fieldex.mercaderista.ui.screens.visits

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.fieldex.mercaderista.data.auth.AuthRepository
import com.fieldex.mercaderista.data.api.dto.Visit
import com.fieldex.mercaderista.data.visits.VisitsRepository
import com.fieldex.mercaderista.util.UiState
import com.fieldex.mercaderista.util.apiErrorMessage
import com.fieldex.mercaderista.util.todayIso
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class VisitsViewModel @Inject constructor(
    private val visitsRepository: VisitsRepository,
    private val authRepository: AuthRepository,
) : ViewModel() {

    private val _uiState = MutableStateFlow<UiState<List<Visit>>>(UiState.Loading)
    val uiState: StateFlow<UiState<List<Visit>>> = _uiState.asStateFlow()

    val user = authRepository.userFlow

    init { load() }

    fun load() {
        viewModelScope.launch {
            _uiState.value = UiState.Loading
            try {
                _uiState.value = UiState.Success(visitsRepository.listVisits(todayIso()))
            } catch (e: Exception) {
                _uiState.value = UiState.Error(apiErrorMessage(e, "Error al cargar visitas."))
            }
        }
    }

    fun logout() = authRepository.logout()
}
