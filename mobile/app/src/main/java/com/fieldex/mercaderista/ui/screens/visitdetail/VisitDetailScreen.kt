package com.fieldex.mercaderista.ui.screens.visitdetail

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.fieldex.mercaderista.ui.components.ConnectivityBanner
import com.fieldex.mercaderista.ui.components.LoadingIndicator
import com.fieldex.mercaderista.ui.components.StatusPill
import com.fieldex.mercaderista.ui.theme.*
import com.fieldex.mercaderista.util.UiState

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VisitDetailScreen(
    onBack: () -> Unit,
    viewModel: VisitDetailViewModel = hiltViewModel(),
) {
    val context = LocalContext.current
    val visitsState by viewModel.visits.collectAsStateWithLifecycle()
    val tasks by viewModel.tasks.collectAsStateWithLifecycle()
    val checkingIn by viewModel.checkingIn.collectAsStateWithLifecycle()
    val checkingOut by viewModel.checkingOut.collectAsStateWithLifecycle()
    val uploading by viewModel.uploading.collectAsStateWithLifecycle()
    val actionError by viewModel.actionError.collectAsStateWithLifecycle()

    var activeTab by remember { mutableStateOf(0) }
    var showCheckoutWarning by remember { mutableStateOf(false) }
    var pendingNotes by remember { mutableStateOf("") }

    var fineGranted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
        )
    }
    var pendingLocationAction by remember { mutableStateOf<(() -> Unit)?>(null) }

    val locationPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        val coarseOk = results[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        val fineOk   = results[Manifest.permission.ACCESS_FINE_LOCATION]   == true
        fineGranted  = fineOk
        if (coarseOk || fineOk) pendingLocationAction?.invoke()
        pendingLocationAction = null
    }

    fun withLocation(action: () -> Unit) {
        val fine   = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION)   == PackageManager.PERMISSION_GRANTED
        val coarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (fine || coarse) {
            fineGranted = fine
            action()
        } else {
            pendingLocationAction = action
            locationPermLauncher.launch(arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
            ))
        }
    }

    val visit = when (val s = visitsState) {
        is UiState.Success -> s.data.find { it.id == viewModel.visitId }
        else -> null
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(visit?.pdvName ?: "Visita", fontWeight = FontWeight.SemiBold, maxLines = 1) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver", tint = Color.White)
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Indigo600,
                    titleContentColor = Color.White,
                ),
            )
        },
        containerColor = Gray50,
    ) { padding ->
        when {
            visitsState is UiState.Loading && visit == null -> LoadingIndicator(modifier = Modifier.padding(padding))
            visitsState is UiState.Error -> Column(modifier = Modifier.padding(padding)) {
                ConnectivityBanner(onRetry = { viewModel.loadAll() })
            }
            visit == null -> Column(modifier = Modifier.padding(padding)) {
                Text("Visita no encontrada.", modifier = Modifier.padding(16.dp), color = Gray500)
            }
            else -> Column(modifier = Modifier.fillMaxSize().padding(padding)) {
                // Header card
                Surface(
                    color = Color.White,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp)
                        .border(1.dp, Gray100, RoundedCornerShape(16.dp)),
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Text(visit.pdvName, fontWeight = FontWeight.Bold, fontSize = 17.sp, color = Gray900)
                        Text(visit.pdvAddress, fontSize = 14.sp, color = Gray500, modifier = Modifier.padding(top = 4.dp, bottom = 8.dp))
                        StatusPill(visit.status, large = true)
                    }
                }

                // Tab switcher
                val nonSystemTaskCount = tasks.count { !it.isSystemTask }
                val tabTitles = listOf(
                    "Detalles",
                    if (nonSystemTaskCount > 0) "Tareas ($nonSystemTaskCount)" else "Tareas",
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .background(Gray100, RoundedCornerShape(12.dp))
                        .padding(4.dp),
                ) {
                    tabTitles.forEachIndexed { idx, title ->
                        val selected = activeTab == idx
                        Surface(
                            onClick = { activeTab = idx },
                            color = if (selected) Color.White else Color.Transparent,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.weight(1f),
                        ) {
                            Box(
                                contentAlignment = androidx.compose.ui.Alignment.Center,
                                modifier = Modifier.padding(vertical = 8.dp),
                            ) {
                                Text(
                                    title,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = if (selected) Indigo600 else Gray500,
                                )
                            }
                        }
                    }
                }

                Spacer(Modifier.height(16.dp))

                Column(modifier = Modifier.verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
                    when (activeTab) {
                        0 -> DetailsTab(
                            visit = visit,
                            checkingIn = checkingIn,
                            checkingOut = checkingOut,
                            onCheckIn = {
                                withLocation { viewModel.checkIn(fineGranted) }
                            },
                            onCheckOut = { notes ->
                                val pendingRequired = tasks.filter { t ->
                                    t.isRequired && t.status != "Completed" && t.status != "Approved"
                                }
                                if (pendingRequired.isNotEmpty()) {
                                    pendingNotes = notes
                                    showCheckoutWarning = true
                                } else {
                                    withLocation { viewModel.checkOut(notes, fineGranted) }
                                }
                            },
                        )
                        1 -> TasksTab(
                            tasks = tasks,
                            canComplete = visit.status == "InProgress",
                            uploading = uploading,
                            onComplete = { taskId, payload -> viewModel.completeTask(taskId, payload) },
                            onUploadPhoto = { taskId, part ->
                                viewModel.uploadPhoto(taskId, part)
                            },
                            onDeletePhoto = { photoId -> viewModel.deletePhoto(photoId) },
                        )
                    }
                }
            }
        }
    }

    if (showCheckoutWarning) {
        val pendingCount = tasks.count { t ->
            t.isRequired && t.status != "Completed" && t.status != "Approved"
        }
        CheckoutWarningDialog(
            pendingCount = pendingCount,
            loading = checkingOut,
            onConfirm = {
                showCheckoutWarning = false
                withLocation { viewModel.checkOut(pendingNotes, fineGranted) }
            },
            onDismiss = { showCheckoutWarning = false },
        )
    }

    actionError?.let { msg ->
        AlertDialog(
            onDismissRequest = { viewModel.clearError() },
            title = { Text("Error") },
            text = { Text(msg) },
            confirmButton = {
                TextButton(onClick = { viewModel.clearError() }) { Text("OK") }
            },
        )
    }
}
