package com.example.mobile.api

import android.content.Context
import androidx.core.content.edit
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

/**
 * Singleton Retrofit client.
 *
 * Call [init] once in MainActivity.onCreate().
 * Call [updateUrl] to change the server address at runtime (saved to SharedPreferences).
 */
object RetrofitClient {

    private const val PREF_NAME    = "dispatch_prefs"
    private const val KEY_BASE_URL = "base_url"

    /** Default: Android emulator → host machine port 5001 */
    private const val DEFAULT_URL = "http://10.0.2.2:5001/"

    private var _api: ApiService? = null
    val api: ApiService
        get() = _api ?: error("RetrofitClient not initialised. Call init() first.")

    /** Initialise (or re-initialise) with the URL saved in SharedPreferences. */
    fun init(context: Context) {
        val url = savedUrl(context)
        build(url)
    }

    /**
     * Change the server URL at runtime.
     * Rebuilds the Retrofit instance and persists the URL.
     * Returns the normalised URL (with trailing slash).
     */
    fun updateUrl(context: Context, rawUrl: String): String {
        val url = rawUrl.trim().let { if (it.endsWith("/")) it else "$it/" }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).edit {
            putString(KEY_BASE_URL, url)
        }
        build(url)
        return url
    }

    fun savedUrl(context: Context): String =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_BASE_URL, DEFAULT_URL) ?: DEFAULT_URL

    // ── private ──────────────────────────────────────────────────

    private fun build(baseUrl: String) {
        val authInterceptor = Interceptor { chain ->
            val req = chain.request().newBuilder()
            TokenHolder.token?.takeIf { it.isNotBlank() }?.let {
                req.addHeader("Authorization", "Bearer $it")
            }
            chain.proceed(req.build())
        }

        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        }

        val client = OkHttpClient.Builder()
            .addInterceptor(authInterceptor)
            .addInterceptor(logging)
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .build()

        _api = Retrofit.Builder()
            .baseUrl(baseUrl)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(ApiService::class.java)
    }
}
