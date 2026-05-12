package com.fieldex.mercaderista.data.api

import com.fieldex.mercaderista.data.auth.LogoutEventBus
import com.fieldex.mercaderista.data.auth.TokenStore
import okhttp3.Interceptor
import okhttp3.Response
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class AuthInterceptor @Inject constructor(
    private val tokenStore: TokenStore,
    private val logoutBus: LogoutEventBus,
) : Interceptor {

    override fun intercept(chain: Interceptor.Chain): Response {
        val token = tokenStore.getToken()
        val request = if (token != null) {
            chain.request().newBuilder()
                .header("Authorization", "Bearer $token")
                .build()
        } else {
            chain.request()
        }
        val response = chain.proceed(request)
        if (response.code == 401) {
            tokenStore.clearToken()
            tokenStore.clearUser()
            logoutBus.emit()
        }
        return response
    }
}
