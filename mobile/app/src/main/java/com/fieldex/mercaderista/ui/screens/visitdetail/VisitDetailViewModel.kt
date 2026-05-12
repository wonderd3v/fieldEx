package com.fieldex.mercaderista.ui.screens.visitdetail

import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.fieldex.mercaderista.data.api.dto.CompleteTaskPayload
import com.fieldex.mercaderista.data.api.dto.Visit
import com.fieldex.mercaderista.data.api.dto.VisitTask
import com.fieldex.mercaderista.data.location.LocationProvider
import com.fieldex.mercaderista.data.visits.VisitTasksRepository
import com.fieldex.mercaderista.data.visits.VisitsRepository
import com.fieldex.mercaderista.util.UiState
import com.fieldex.mercaderista.util.apiErrorMessage
import com.fieldex.mercaderista.util.todayIso
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import okhttp3.MultipartBody
import javax.inject.Inject

@HiltViewModel
class VisitDetailViewModel @Inject constructor(
    private val visitsRepository: VisitsRepository,
    private val tasksRepository: VisitTasksRepository,
    private val locationProvider: LocationProvider,
    savedStateHandle: SavedStateHandle,
) : ViewModel() {

    val visitId: Int = checkNotNull(savedStateHandle["id"])

    private val _visits = MutableStateFlow<UiState<List<Visit>>>(UiState.Loading)
    val visits: StateFlow<UiState<List<Visit>>> = _visits.asStateFlow()

    private val _tasks = MutableStateFlow<List<VisitTask>>(emptyList())
    val tasks: StateFlow<List<VisitTask>> = _tasks.asStateFlow()

    private val _actionError = MutableStateFlow<String?>(null)
    val actionError: StateFlow<String?> = _actionError.asStateFlow()

    private val _checkingIn = MutableStateFlow(false)
    val checkingIn: StateFlow<Boolean> = _checkingIn.asStateFlow()

    private val _checkingOut = MutableStateFlow(false)
    val checkingOut: StateFlow<Boolean> = _checkingOut.asStateFlow()

    private val _uploading = MutableStateFlow(false)
    val uploading: StateFlow<Boolean> = _uploading.asStateFlow()

    init { loadAll() }

    fun loadAll() {
        loadVisits()
        loadTasks()
    }

    private fun loadVisits() {
        viewModelScope.launch {
            _visits.value = UiState.Loading
            try {
                _visits.value = UiState.Success(visitsRepository.listVisits(todayIso()))
            } catch (e: Exception) {
                _visits.value = UiState.Error(apiErrorMessage(e, "Error al cargar visitas."))
            }
        }
    }

    fun loadTasks() {
        viewModelScope.launch {
            try {
                _tasks.value = tasksRepository.listTasks(visitId)
            } catch (_: Exception) { }
        }
    }

    fun checkIn(fineGranted: Boolean = true) {
        viewModelScope.launch {
            _checkingIn.value = true
            _actionError.value = null
            try {
                val loc = locationProvider.getCurrent(fineGranted)
                visitsRepository.checkIn(visitId, loc.latitude, loc.longitude)
                loadAll()
            } catch (e: Exception) {
                _actionError.value = apiErrorMessage(e, "Error en check-in.")
            } finally {
                _checkingIn.value = false
            }
        }
    }

    fun checkOut(notes: String, fineGranted: Boolean = true) {
        viewModelScope.launch {
            _checkingOut.value = true
            _actionError.value = null
            try {
                val loc = locationProvider.getCurrent(fineGranted)
                visitsRepository.checkOut(visitId, loc.latitude, loc.longitude, notes)
                loadAll()
            } catch (e: Exception) {
                _actionError.value = apiErrorMessage(e, "Error en check-out.")
            } finally {
                _checkingOut.value = false
            }
        }
    }

    fun completeTask(taskId: Int, payload: CompleteTaskPayload) {
        viewModelScope.launch {
            try {
                tasksRepository.completeTask(taskId, payload)
                loadTasks()
            } catch (e: Exception) {
                _actionError.value = apiErrorMessage(e, "No se pudo completar la tarea.")
            }
        }
    }

    fun uploadPhoto(taskId: Int, part: MultipartBody.Part) {
        viewModelScope.launch {
            _uploading.value = true
            try {
                tasksRepository.uploadPhoto(taskId, part)
                loadTasks()
            } catch (e: Exception) {
                _actionError.value = apiErrorMessage(e, "No se pudo subir la foto.")
            } finally {
                _uploading.value = false
            }
        }
    }

    fun deletePhoto(photoId: Int) {
        viewModelScope.launch {
            try {
                tasksRepository.deletePhoto(photoId)
                loadTasks()
            } catch (e: Exception) {
                _actionError.value = apiErrorMessage(e, "No se pudo eliminar la foto.")
            }
        }
    }

    fun clearError() { _actionError.value = null }
}
