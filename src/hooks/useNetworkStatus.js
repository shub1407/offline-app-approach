import NetInfo from "@react-native-community/netinfo"
import { useEffect, useState } from "react"

export function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState(false)
  const [networkType, setNetworkType] = useState(null)

  useEffect(() => {
    console.log("📡 Setting up network monitoring...")

    // Check initial network state
    NetInfo.fetch().then((state) => {
      setIsConnected(state.isConnected)
      setNetworkType(state.type)
      console.log(
        `📡 Initial network state: ${state.isConnected ? "ONLINE" : "OFFLINE"}`
      )
    })

    // Listen for network changes
    const unsubscribe = NetInfo.addEventListener((state) => {
      const wasConnected = isConnected
      setIsConnected(state.isConnected)
      setNetworkType(state.type)

      console.log(
        `📡 Network changed: ${state.isConnected ? "ONLINE" : "OFFLINE"}`
      )

      // Important: Only trigger sync when going from offline to online
      if (!wasConnected && state.isConnected) {
        console.log("🌐 Device came online! Background sync will start soon...")
        // BackgroundFetch will automatically trigger our sync task
      }
    })

    return () => {
      console.log("📡 Cleaning up network listener")
      unsubscribe()
    }
  }, [isConnected]) // Include isConnected in dependency

  return {
    isConnected,
    networkType,
    // Helper methods for components
    isOnline: isConnected,
    isOffline: !isConnected,
  }
}
