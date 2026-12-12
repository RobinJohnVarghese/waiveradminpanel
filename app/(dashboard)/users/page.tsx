import { getUsers } from "@/actions/get-users"
import { Client } from "./_components/client"

export const dynamic = "force-dynamic"

export default async function UsersPage() {
  const users = await getUsers("CTR")
  const safeUsers = Array.isArray(users) ? users : []
  const loadFailed = !Array.isArray(users)

  return (
    <div className="bg-white p-4">
      <h2 className="text-2xl">Users</h2>
      {loadFailed && (
        <div className="my-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Unable to load users right now (the server took too long or returned an error). Please refresh to try again.
        </div>
      )}
      <Client data={safeUsers} />
    </div>
  )
}
