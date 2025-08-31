import { Stack } from "expo-router"
import { SQLiteProvider } from "expo-sqlite"
import React, { Suspense, useEffect } from "react"
import { Text } from "react-native"
import { DatabaseProvider } from "../src/database/providers/DatabaseProvider"
export default function RootLayout() {
  useEffect(() => {
    const initializeApp = async () => {
      console.log("🚀 Initializing app...")

      // Set up authentication (if you have login)
      // await apiClient.setAuthToken('your-auth-token');

      // Register background sync
      // await BackgroundSyncManager.registerBackgroundSync()

      console.log("✅ App initialization complete")
    }

    initializeApp()
  }, [])
  return (
    <Suspense fallback={<Text>Loading...</Text>}>
      <SQLiteProvider databaseName="mydb.db" useSuspense>
        <DatabaseProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
          </Stack>
        </DatabaseProvider>
      </SQLiteProvider>
    </Suspense>
  )
}
