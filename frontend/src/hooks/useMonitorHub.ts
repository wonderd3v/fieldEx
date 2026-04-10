import { useEffect, useRef } from 'react'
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

export function useMonitorHub(onEvent: (event: VisitStatusChangedEvent) => void) {
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent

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

    connection.start().catch(err => console.error('SignalR connection error:', err))
    connectionRef.current = connection

    return () => {
      connection.stop()
    }
  }, [])

  return connectionRef
}
