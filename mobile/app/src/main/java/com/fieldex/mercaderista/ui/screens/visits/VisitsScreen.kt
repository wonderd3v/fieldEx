package com.fieldex.mercaderista.ui.screens.visits

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.fieldex.mercaderista.ui.components.ConnectivityBanner
import com.fieldex.mercaderista.ui.components.LoadingIndicator
import com.fieldex.mercaderista.ui.theme.*
import com.fieldex.mercaderista.util.UiState
import com.fieldex.mercaderista.util.todayLabel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VisitsScreen(
    onVisitClick: (Int) -> Unit,
    viewModel: VisitsViewModel = hiltViewModel(),
) {
    val uiState by viewModel.uiState.collectAsStateWithLifecycle()
    val pullState = rememberPullToRefreshState()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Mis visitas", fontWeight = FontWeight.SemiBold) },
                actions = {
                    TextButton(onClick = { viewModel.logout() }) {
                        Text("Salir", color = androidx.compose.ui.graphics.Color.White)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Indigo600,
                    titleContentColor = androidx.compose.ui.graphics.Color.White,
                ),
            )
        },
        containerColor = Gray50,
    ) { padding ->
        PullToRefreshBox(
            isRefreshing = uiState is UiState.Loading,
            onRefresh = { viewModel.load() },
            state = pullState,
            modifier = Modifier.fillMaxSize().padding(padding),
        ) {
            when (val s = uiState) {
                is UiState.Loading -> LoadingIndicator()
                is UiState.Error -> Column {
                    ConnectivityBanner(onRetry = { viewModel.load() })
                }
                is UiState.Success -> {
                    LazyColumn(
                        contentPadding = PaddingValues(bottom = 24.dp),
                    ) {
                        item {
                            Text(
                                todayLabel(),
                                fontSize = 13.sp,
                                color = Gray500,
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                            )
                        }
                        if (s.data.isEmpty()) {
                            item {
                                Box(
                                    modifier = Modifier.fillMaxWidth().padding(top = 80.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text("No hay visitas para hoy", fontSize = 15.sp, color = Gray400)
                                }
                            }
                        } else {
                            items(s.data, key = { it.id }) { visit ->
                                VisitCard(visit = visit, onClick = { onVisitClick(visit.id) })
                            }
                        }
                    }
                }
            }
        }
    }
}
