import { Account, Client, Storage, TablesDB } from 'appwrite'
import { appwriteConfig } from './config'

/**
 * Shared Appwrite browser client. All AI traffic is client-side too, so this
 * is the only backend the app talks to (architecture section 1).
 */
export const client = new Client()
  .setEndpoint(appwriteConfig.endpoint)
  .setProject(appwriteConfig.projectId)

export const account = new Account(client)
export const tablesDB = new TablesDB(client)
export const storage = new Storage(client)
