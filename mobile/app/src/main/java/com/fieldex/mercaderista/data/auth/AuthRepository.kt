package com.fieldex.mercaderista.data.auth

import com.fieldex.mercaderista.data.api.FieldExApi
import com.fieldex.mercaderista.data.api.dto.LoginRequest
import com.fieldex.mercaderista.di.ApplicationScope
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import javax.inject.Inject
import javax.inject.Singleton

@Serializable
data class AuthUser(
    val id: Int,
    val username: String,
    val name: String,
    val role: String,
)

@Singleton
class AuthRepository @Inject constructor(
    private val api: FieldExApi,
    private val tokenStore: TokenStore,
    private val logoutBus: LogoutEventBus,
    @ApplicationScope private val appScope: CoroutineScope,
) {
    private val _tokenFlow = MutableStateFlow(tokenStore.getToken())
    val tokenFlow: StateFlow<String?> = _tokenFlow.asStateFlow()

    private val _userFlow = MutableStateFlow(loadUser())
    val userFlow: StateFlow<AuthUser?> = _userFlow.asStateFlow()

    init {
        appScope.launch {
            logoutBus.events.collect {
                _tokenFlow.value = null
                _userFlow.value = null
            }
        }
    }

    private fun loadUser(): AuthUser? {
        val json = tokenStore.getUser() ?: return null
        return try { Json.decodeFromString(json) } catch (_: Exception) { null }
    }

    suspend fun login(username: String, password: String) {
        val response = api.login(LoginRequest(username.trim(), password))
        if (response.role != "Promoter") {
            throw IllegalStateException("Esta app es para mercaderistas únicamente.")
        }
        val user = AuthUser(response.id, response.username, response.name, response.role)
        tokenStore.saveToken(response.accessToken)
        tokenStore.saveUser(Json.encodeToString(user))
        _tokenFlow.value = response.accessToken
        _userFlow.value = user
    }

    fun logout() {
        tokenStore.clearToken()
        tokenStore.clearUser()
        _tokenFlow.value = null
        _userFlow.value = null
    }
}
