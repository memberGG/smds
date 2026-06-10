package com.example.mobile.viewmodel

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.mobile.api.RetrofitClient
import com.example.mobile.data.Task
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class TaskViewModel : ViewModel() {

    private val _tasks   = MutableStateFlow<List<Task>>(emptyList())
    val tasks = _tasks.asStateFlow()

    private val _loading = MutableStateFlow(false)
    val loading = _loading.asStateFlow()

    private val _error   = MutableStateFlow<String?>(null)
    val error = _error.asStateFlow()

    fun loadTasks(staffId: Int) {
        viewModelScope.launch {
            _loading.value = true
            _error.value   = null
            try {
                val result = withContext(Dispatchers.IO) {
                    val r = RetrofitClient.api.getTasks(staffId = staffId)
                    if (r.isSuccessful) r.body() ?: emptyList()
                    else { _error.value = "Load failed (${r.code()})"; emptyList() }
                }
                _tasks.value = result
            } catch (e: Exception) {
                _error.value = when {
                    e.message?.contains("Unable to resolve host") == true -> "Cannot connect to backend — check API URL in Connection Settings"
                    else -> e.message ?: "Load failed"
                }
            }
            _loading.value = false
        }
    }

    fun updateStatus(taskId: Int, status: String) {
        viewModelScope.launch {
            try {
                val r = RetrofitClient.api.updateTaskStatus(taskId, mapOf("status" to status))
                if (r.isSuccessful) {
                    _tasks.value = _tasks.value.map {
                        if (it.id == taskId) it.copy(status = status) else it
                    }
                }
            } catch (_: Exception) { /* silent – user can retry */ }
        }
    }

    fun refresh(staffId: Int) = loadTasks(staffId)
}
