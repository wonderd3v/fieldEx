import { useEffect, useLayoutEffect, useRef } from 'react'
import { HubConnectionBuilder, type HubConnection } from '@microsoft/signalr'

export interface VisitStatusChangedEvent {
  visitId: number
  userId: number
  userName: string
  pdvId: number
  pdvName: string
  status: string
  latitude: number | null
  longitude: number | null
  timestamp: string
}

export function useMonitorHub(
  onEvent: (event: VisitStatusChangedEvent) => void,
  onConnectionChange: (connected: boolean) => void,
) {
  const onEventRef = useRef(onEvent)
  const onConnectionChangeRef = useRef(onConnectionChange)

  useLayoutEffect(() => {
    onEventRef.current = onEvent
    onConnectionChangeRef.current = onConnectionChange
  })

  const connectionRef = useRef<HubConnection | null>(null)

  useEffect(() => {
    const connection = new HubConnectionBuilder()
      .withUrl('/hubs/monitor', {
        accessTokenFactory: () => localStorage.getItem('token') ?? ''
      })
      .withAutomaticReconnect()
      .build()

    connection.on('VisitStatusChanged', (event: VisitStatusChangedEvent) => {
      onEventRef.current(event)
    })

    connection.onclose(() => onConnectionChangeRef.current(false))
    connection.onreconnecting(() => onConnectionChangeRef.current(false))
    connection.onreconnected(() => onConnectionChangeRef.current(true))

    connection.start()
      .then(() => onConnectionChangeRef.current(true))
      .catch(err => console.error('SignalR connection error:', err))
    connectionRef.current = connection

    return () => {
      connection.stop()
    }
  }, [])

  return connectionRef
}
