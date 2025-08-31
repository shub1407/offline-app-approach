import axios from "axios"
import * as SecureStore from "expo-secure-store"

export class ApiClient {
  constructor(baseURL = "http://192.168.137.1:3000") {
    // Create axios instance with default config
    this.client = axios.create({
      baseURL,
      timeout: 10000, // 10 second timeout
      headers: {
        "Content-Type": "application/json",
      },
    })

    // Set up automatic token handling
    this.setupInterceptors()
  }

  setupInterceptors() {
    // BEFORE every request: Add auth token automatically
    this.client.interceptors.request.use(
      async (config) => {
        try {
          // Get token from secure storage
          const token = await SecureStore.getItemAsync("auth_token")
          if (token) {
            config.headers.Authorization = `Bearer ${token}`
            console.log("🔐 Added auth token to request")
          }
        } catch (error) {
          console.log("⚠️ Failed to get auth token:", error)
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    // AFTER every response: Handle auth errors
    this.client.interceptors.response.use(
      (response) => {
        console.log(
          `✅ API call successful: ${response.config.method.toUpperCase()} ${
            response.config.url
          }`
        )
        return response
      },
      async (error) => {
        if (error.response?.status === 401) {
          console.log("🔐 Auth token expired, clearing it")
          await SecureStore.deleteItemAsync("auth_token")
        }

        console.error(`❌ API call failed: ${error.message}`)
        return Promise.reject(error)
      }
    )
  }

  // Save auth token securely
  async setAuthToken(token) {
    await SecureStore.setItemAsync("auth_token", token)
    console.log("🔐 Auth token saved securely")
  }

  // Get current auth token
  async getAuthToken() {
    return await SecureStore.getItemAsync("auth_token")
  }

  // Clear auth token (logout)
  async clearAuthToken() {
    await SecureStore.deleteItemAsync("auth_token")
    console.log("🔐 Auth token cleared")
  }

  // Wrapper methods for different HTTP methods
  async get(url, config = {}) {
    const response = await this.client.get(url, config)
    return response.data
  }

  async post(url, data, config = {}) {
    const response = await this.client.post(url, data, config)
    return response.data
  }

  async put(url, data, config = {}) {
    const response = await this.client.put(url, data, config)
    return response.data
  }

  async delete(url, config = {}) {
    const response = await this.client.delete(url, config)
    return response.data
  }
}

// Global instance - create once, use everywhere
export const apiClient = new ApiClient()
