import { Stack } from "expo-router"
import { SQLiteProvider } from "expo-sqlite"
import { Suspense } from "react"
import { Text } from "react-native"
import { DatabaseProvider } from "../src/database/providers/DatabaseProvider"
export default function RootLayout() {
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
