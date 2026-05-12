package com.fieldex.mercaderista.ui.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.fieldex.mercaderista.ui.screens.login.LoginScreen
import com.fieldex.mercaderista.ui.screens.visitdetail.VisitDetailScreen
import com.fieldex.mercaderista.ui.screens.visits.VisitsScreen
import kotlinx.coroutines.flow.drop

@Composable
fun FieldExNavHost(
    navController: NavHostController = rememberNavController(),
    viewModel: MainViewModel = hiltViewModel(),
) {
    val token by viewModel.tokenFlow.collectAsStateWithLifecycle()

    LaunchedEffect(Unit) {
        viewModel.tokenFlow.drop(1).collect { t ->
            if (t == null) {
                navController.navigate(Routes.LOGIN) {
                    popUpTo(0) { inclusive = true }
                }
            } else {
                navController.navigate(Routes.VISITS) {
                    popUpTo(Routes.LOGIN) { inclusive = true }
                }
            }
        }
    }

    NavHost(
        navController = navController,
        startDestination = if (token != null) Routes.VISITS else Routes.LOGIN,
    ) {
        composable(Routes.LOGIN) {
            LoginScreen()
        }
        composable(Routes.VISITS) {
            VisitsScreen(onVisitClick = { visitId ->
                navController.navigate(Routes.visitDetail(visitId))
            })
        }
        composable(
            route = Routes.VISIT_DETAIL,
            arguments = listOf(navArgument("id") { type = NavType.IntType }),
        ) {
            VisitDetailScreen(onBack = { navController.popBackStack() })
        }
    }
}
