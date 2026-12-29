import { useQuery } from '@tanstack/react-query'
import { api, call } from '../api/client'
import { useCurrentUser } from '../auth/useAuth'

/** Whose data a page shows: the signed-in user, or one of their clients (looked up for the name). */
export function useAthlete(athleteId: number) {
  const user = useCurrentUser()
  const isSelf = athleteId === user.id
  const client = useQuery({
    queryKey: ['client', athleteId],
    queryFn: () => call(api.GET('/api/v1/clients/{athleteId}', { params: { path: { athleteId } } })),
    enabled: !isSelf,
  })
  return {
    isSelf,
    name: isSelf ? user.displayName : client.data?.athlete?.displayName,
    timezone: isSelf ? user.timezone : client.data?.athlete?.timezone,
    possessive: isSelf ? 'My' : client.data?.athlete?.displayName ? `${client.data.athlete.displayName}'s` : '',
  }
}
