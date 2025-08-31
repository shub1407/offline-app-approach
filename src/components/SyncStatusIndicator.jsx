import { StyleSheet, Text, View } from "react-native"

export function SyncStatusIndicator({ syncState }) {
  const { isConnected, isSyncing, lastSyncTime, syncError } = syncState

  if (!isConnected) {
    return (
      <View style={[styles.container, styles.offline]}>
        <Text style={styles.text}>📴 Offline</Text>
      </View>
    )
  }

  if (isSyncing) {
    return (
      <View style={[styles.container, styles.syncing]}>
        <Text style={styles.text}>🔄 Syncing...</Text>
      </View>
    )
  }

  if (syncError) {
    return (
      <View style={[styles.container, styles.error]}>
        <Text style={styles.text}>⚠️ Sync Error</Text>
      </View>
    )
  }

  if (lastSyncTime) {
    const timeAgo = Math.round((Date.now() - lastSyncTime) / 1000 / 60)
    return (
      <View style={[styles.container, styles.synced]}>
        <Text style={styles.text}>✅ Synced {timeAgo}m ago</Text>
      </View>
    )
  }

  return null
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: "center",
  },
  offline: { backgroundColor: "#ff9500" },
  syncing: { backgroundColor: "#007AFF" },
  error: { backgroundColor: "#ff3b30" },
  synced: { backgroundColor: "#34c759" },
  text: {
    color: "white",
    fontSize: 12,
    fontWeight: "500",
  },
})
