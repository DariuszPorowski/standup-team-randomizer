import { shuffle, type RandomSource } from './randomizer.ts'

export interface TeamMember {
  id: string
  name: string
  github: string
  isPresent: boolean
}

export interface SpeakingOrder {
  memberIds: readonly string[]
  /** Local calendar date, as YYYY-MM-DD. */
  shuffledOn: string
}

export interface AppState {
  githubContextUrl: string
  members: readonly TeamMember[]
  order: SpeakingOrder | null
}

function presentMemberIds(members: readonly TeamMember[]): string[] {
  return members.filter((member) => member.isPresent).map((member) => member.id)
}

/** Replaces the team. An existing order drops absent members and appends latecomers. */
export function withMembers(state: AppState, members: readonly TeamMember[]): AppState {
  if (!state.order) {
    return { ...state, members }
  }

  const presentIds = presentMemberIds(members)
  const keptIds = state.order.memberIds.filter((id) => presentIds.includes(id))
  const memberIds = [...keptIds, ...presentIds.filter((id) => !keptIds.includes(id))]

  return {
    ...state,
    members,
    order: memberIds.length > 0 ? { ...state.order, memberIds } : null,
  }
}

export function updateMember(
  state: AppState,
  id: string,
  changes: Partial<Omit<TeamMember, 'id'>>,
): AppState {
  return withMembers(state, state.members.map((member) => (
    member.id === id ? { ...member, ...changes } : member
  )))
}

export function removeMember(state: AppState, id: string): AppState {
  return withMembers(state, state.members.filter((member) => member.id !== id))
}

function insertAt<T>(values: readonly T[], index: number, value: T): T[] {
  return [...values.slice(0, index), value, ...values.slice(index)]
}

/** Puts a removed member back in the place they had in `previous`, keeping later changes. */
export function restoreMember(state: AppState, previous: AppState, id: string): AppState {
  const memberIndex = previous.members.findIndex((member) => member.id === id)
  const orderIndex = previous.order?.memberIds.indexOf(id) ?? -1
  // Removing the last person in the order clears it, so start again from the previous one.
  const currentOrder = state.order ?? (previous.order && { ...previous.order, memberIds: [] })
  const order = currentOrder && orderIndex >= 0
    ? { ...currentOrder, memberIds: insertAt(currentOrder.memberIds, orderIndex, id) }
    : state.order

  return withMembers(
    { ...state, order },
    insertAt(state.members, memberIndex, previous.members[memberIndex]),
  )
}

export function shuffleOrder(
  state: AppState,
  shuffledOn: string,
  random?: RandomSource,
): AppState {
  const memberIds = shuffle(presentMemberIds(state.members), random)
  return { ...state, order: memberIds.length > 0 ? { memberIds, shuffledOn } : null }
}

export function membersInOrder(state: AppState): TeamMember[] {
  return (state.order?.memberIds ?? []).flatMap((id) => (
    state.members.find((member) => member.id === id) ?? []
  ))
}

export function toDateStamp(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function formatDateStamp(stamp: string): string {
  const [year, month, day] = stamp.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'long' })
    .format(new Date(year, month - 1, day))
}
