import { withMembers, type AppState, type SpeakingOrder, type TeamMember } from './app-state.ts'
import { parseGitHubContext } from './github-links.ts'

type MemberIdFactory = () => string

const MEMBER_PARAMETER = 'm'
const GITHUB_PARAMETER = 'gh'
const ORDER_PARAMETER = 'o'
const ORDER_DATE_PARAMETER = 'd'
const STATE_PARAMETERS = [
  MEMBER_PARAMETER,
  GITHUB_PARAMETER,
  ORDER_PARAMETER,
  ORDER_DATE_PARAMETER,
]
const REMOVED_PARAMETERS = ['github', 'member', 'team', 'v']

export function createMemberId(): string {
  // randomUUID only exists in secure contexts, so plain HTTP hosts need a fallback.
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function normalizeGitHubUsername(username: string): string {
  return username.trim().replace(/^@+/, '')
}

/** State lives in the fragment, which browsers never send. Older links used the query. */
function readStateParameters(url: URL): URLSearchParams {
  const fragment = new URLSearchParams(url.hash.slice(1))
  return STATE_PARAMETERS.some((parameter) => fragment.has(parameter))
    ? fragment
    : url.searchParams
}

function decodeMember(encodedMember: string): Omit<TeamMember, 'id'> | null {
  try {
    const value: unknown = JSON.parse(encodedMember)
    if (!Array.isArray(value) || typeof value[0] !== 'string' || !value[0].trim()) {
      return null
    }

    return {
      name: value[0].trim(),
      github: typeof value[1] === 'string' ? normalizeGitHubUsername(value[1]) : '',
      isPresent: value[2] !== 0,
    }
  } catch {
    return null
  }
}

function encodeMember(member: TeamMember): string {
  const value: Array<string | number> = [member.name.trim()]
  const github = normalizeGitHubUsername(member.github)

  if (github || !member.isPresent) {
    value.push(github)
  }
  if (!member.isPresent) {
    value.push(0)
  }

  return JSON.stringify(value)
}

/** The order lists positions in the member list, such as `2.0.1`. */
function decodeOrder(
  parameters: URLSearchParams,
  members: ReadonlyArray<TeamMember | null>,
): SpeakingOrder | null {
  const shuffledOn = parameters.get(ORDER_DATE_PARAMETER) ?? ''
  if (!/^\d{4}-\d{2}-\d{2}$/.test(shuffledOn)) {
    return null
  }

  const positions = new Set((parameters.get(ORDER_PARAMETER) ?? '').split('.'))
  const memberIds = [...positions].flatMap((position) => (
    /^\d+$/.test(position) ? members[Number(position)]?.id ?? [] : []
  ))
  return memberIds.length > 0 ? { memberIds, shuffledOn } : null
}

export function readAppStateFromUrl(
  url: URL,
  createId: MemberIdFactory = createMemberId,
): AppState {
  const parameters = readStateParameters(url)
  const githubPath = parameters.get(GITHUB_PARAMETER)
  const members = parameters.getAll(MEMBER_PARAMETER).map((encodedMember) => {
    const member = decodeMember(encodedMember)
    return member && { id: createId(), ...member }
  })

  return withMembers(
    {
      githubContextUrl: githubPath
        ? parseGitHubContext(`https://github.com/${githubPath}`)?.url ?? ''
        : '',
      members: [],
      order: decodeOrder(parameters, members),
    },
    members.filter((member) => member !== null),
  )
}

export function writeAppStateToUrl(url: URL, state: AppState): URL {
  const nextUrl = new URL(url)
  for (const parameter of [...STATE_PARAMETERS, ...REMOVED_PARAMETERS]) {
    nextUrl.searchParams.delete(parameter)
  }

  const fragment = new URLSearchParams()
  state.members.forEach((member) => fragment.append(MEMBER_PARAMETER, encodeMember(member)))

  const githubContext = parseGitHubContext(state.githubContextUrl)
  if (githubContext) {
    fragment.set(GITHUB_PARAMETER, new URL(githubContext.url).pathname.slice(1))
  }

  if (state.order) {
    const positions = state.order.memberIds.map((id) => (
      state.members.findIndex((member) => member.id === id)
    ))
    fragment.set(ORDER_PARAMETER, positions.join('.'))
    fragment.set(ORDER_DATE_PARAMETER, state.order.shuffledOn)
  }

  nextUrl.hash = fragment.toString()
  return nextUrl
}
