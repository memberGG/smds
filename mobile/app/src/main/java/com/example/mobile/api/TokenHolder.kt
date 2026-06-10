package com.example.mobile.api

object TokenHolder {
    var token: String? = null
    var staffId: Int = 0
    var staffName: String = ""

    fun setLogin(token: String, staffId: Int, staffName: String) {
        this.token    = token
        this.staffId  = staffId
        this.staffName = staffName
    }

    fun clear() {
        token     = null
        staffId   = 0
        staffName = ""
    }
}
