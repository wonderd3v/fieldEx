package com.fieldex.mercaderista.ui.navigation

object Routes {
    const val LOGIN         = "login"
    const val VISITS        = "visits"
    const val VISIT_DETAIL  = "visit/{id}"

    fun visitDetail(id: Int) = "visit/$id"
}
