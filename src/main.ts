import { parseGitHubContext } from './github-links.ts'
import {
  createAddMemberForm,
  createMemberEditor,
  createMemberRow,
  createOrderItem,
} from './member-view.ts'
import { shuffle } from './randomizer.ts'
import { elements } from './shell.ts'
import {
  createMemberId,
  normalizeGitHubUsername,
  readGitHubContextFromUrl,
  readMembersFromUrl,
  writeAppStateToUrl,
  type TeamMember,
} from './url-state.ts'

type Theme = 'auto' | 'light' | 'dark'

const THEME_STORAGE_KEY = 'standup-randomizer-theme'
const EDIT_BUTTON = '[data-action="edit-member"]'
const TODAY = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'long',
}).format(new Date())

let members = readMembersFromUrl(new URL(window.location.href))
let githubContextUrl = readGitHubContextFromUrl(new URL(window.location.href))
let orderedMemberIds: string[] | null = null
let currentShareUrl = window.location.href
let toastTimer: number | undefined

function parseGitHubContextInput(value: string): ReturnType<typeof parseGitHubContext> {
  const input = value.trim()
  if (!input) {
    return null
  }

  const candidate = /^https?:\/\//i.test(input)
    ? input
    : `https://github.com/${input.replace(/^github\.com\//i, '').replace(/^\/+/, '')}`
  return parseGitHubContext(candidate)
}

function formatGitHubContextInput(value: string): string {
  const githubContext = parseGitHubContext(value)
  return githubContext
    ? new URL(githubContext.url).pathname.slice(1)
    : ''
}

function setAddMemberFormOpen(isOpen: boolean): void {
  elements.addMemberRegion.replaceChildren(...(isOpen ? [createAddMemberForm()] : []))
  elements.addMemberButton.hidden = isOpen
  renderMemberSummary()
}

function renderMemberSummary(): void {
  const isAddFormOpen = elements.addMemberRegion.hasChildNodes()
  elements.memberList.hidden = members.length === 0
  elements.memberEmpty.hidden = members.length > 0 || isAddFormOpen
  elements.teamCount.textContent = String(members.length)
}

function renderMembers(): void {
  elements.memberList.replaceChildren(...members.map(createMemberRow))
  setAddMemberFormOpen(members.length === 0)
}

function findMember(target: EventTarget | null): { member: TeamMember, row: HTMLElement } | null {
  const row = target instanceof Element
    ? target.closest<HTMLElement>('[data-member-id]')
    : null
  const member = members.find((candidate) => candidate.id === row?.dataset.memberId)
  return row && member ? { member, row } : null
}

function focusFirst(root: ParentNode, selector: string): void {
  root.querySelector<HTMLElement>(selector)?.focus()
}

function openMemberEditor(member: TeamMember, row: HTMLElement): void {
  const editor = createMemberEditor(member)
  row.replaceWith(editor)
  focusFirst(editor, 'input')
}

function showMemberRow(member: TeamMember, row: HTMLElement, focusSelector: string): void {
  const nextRow = createMemberRow(member)
  row.replaceWith(nextRow)
  focusFirst(nextRow, focusSelector)
}

function renderOrder(): void {
  const presentMembers = members.filter((member) => member.isPresent)
  elements.shuffleButton.disabled = presentMembers.length === 0
  elements.shuffleButtonLabel.textContent = orderedMemberIds ? 'Shuffle again' : 'Shuffle order'
  elements.orderList.replaceChildren()

  if (!orderedMemberIds) {
    elements.orderList.hidden = true
    elements.orderEmpty.hidden = false
    elements.copyOrderButton.hidden = true
    elements.orderMeta.hidden = true
    elements.orderMeta.textContent = ''

    if (members.length === 0) {
      elements.orderEmptyText.textContent = 'No team members'
    } else if (presentMembers.length === 0) {
      elements.orderEmptyText.textContent = 'No members present'
    } else {
      elements.orderEmptyText.textContent = `${presentMembers.length} ready to shuffle`
    }

    return
  }

  const memberById = new Map(members.map((member) => [member.id, member]))
  const orderedMembers = orderedMemberIds
    .map((id) => memberById.get(id))
    .filter((member): member is TeamMember => Boolean(member))

  orderedMembers.forEach((member, index) => {
    elements.orderList.append(createOrderItem(member, index, githubContextUrl))
  })

  elements.orderEmpty.hidden = true
  elements.orderList.hidden = false
  elements.copyOrderButton.hidden = false
  elements.orderMeta.hidden = false
  elements.orderMeta.textContent = TODAY
}

function syncUrl(): void {
  const nextUrl = writeAppStateToUrl(
    new URL(window.location.href),
    members,
    githubContextUrl,
  )
  currentShareUrl = nextUrl.href
  elements.shareUrl.value = currentShareUrl

  try {
    window.history.replaceState(null, '', nextUrl.href)
  } catch {
    // The input still contains the canonical URL when history is unavailable.
  }
}

function render(): void {
  renderMembers()
  renderOrder()
}

function announce(message: string): void {
  elements.liveRegion.textContent = ''
  window.setTimeout(() => {
    elements.liveRegion.textContent = message
  }, 0)
}

function showToast(message: string): void {
  if (toastTimer !== undefined) {
    window.clearTimeout(toastTimer)
  }

  elements.toastText.textContent = message
  elements.toast.hidden = false
  elements.toast.classList.remove('toast--visible')
  window.requestAnimationFrame(() => elements.toast.classList.add('toast--visible'))
  toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove('toast--visible')
    window.setTimeout(() => {
      elements.toast.hidden = true
    }, 160)
  }, 2200)
}

function commitMembers(message: string): void {
  orderedMemberIds = null
  syncUrl()
  renderMemberSummary()
  renderOrder()
  announce(message)
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.append(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()

  if (!copied) {
    throw new Error('Copy command failed')
  }
}

function readMemberForm(form: HTMLFormElement): Pick<TeamMember, 'name' | 'github'> {
  const formData = new FormData(form)
  return {
    name: String(formData.get('name') ?? '').trim(),
    github: normalizeGitHubUsername(String(formData.get('github') ?? '')),
  }
}

function openAddMemberForm(): void {
  setAddMemberFormOpen(true)
  focusFirst(elements.addMemberRegion, 'input')
}

function closeAddMemberForm(): void {
  setAddMemberFormOpen(false)
  const opener = members.length > 0 ? elements.addMemberButton : elements.emptyAddMemberButton
  opener.focus()
}

function loadTheme(): Theme {
  try {
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY)
    if (storedTheme === 'auto' || storedTheme === 'light' || storedTheme === 'dark') {
      return storedTheme
    }
  } catch {
    // Storage can be unavailable in privacy-focused browser contexts.
  }

  return 'auto'
}

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.colorMode = theme
  elements.themeSelect.value = theme

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // The selected theme still applies for the current page.
  }
}

elements.skipLink.addEventListener('click', (event) => {
  // Following the link would change the hash and reset the page state.
  event.preventDefault()
  elements.mainContent.focus()
})

elements.addMemberButton.addEventListener('click', openAddMemberForm)
elements.emptyAddMemberButton.addEventListener('click', openAddMemberForm)

elements.addMemberRegion.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('[data-action="cancel-add"]')) {
    closeAddMemberForm()
  }
})

elements.addMemberRegion.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeAddMemberForm()
  }
})

elements.addMemberRegion.addEventListener('submit', (event) => {
  event.preventDefault()

  const form = event.target
  if (!(form instanceof HTMLFormElement) || !form.reportValidity()) {
    return
  }

  const member = { id: createMemberId(), isPresent: true, ...readMemberForm(form) }
  members.push(member)
  elements.memberList.append(createMemberRow(member))
  commitMembers(`${member.name} added`)
  closeAddMemberForm()
})

elements.memberList.addEventListener('change', (event) => {
  const checkbox = event.target
  const found = findMember(checkbox)
  if (!found || !(checkbox instanceof HTMLInputElement) || checkbox.type !== 'checkbox') {
    return
  }

  const { member, row } = found
  member.isPresent = checkbox.checked
  showMemberRow(member, row, 'input[type="checkbox"]')
  commitMembers(`${member.name} marked ${member.isPresent ? 'present' : 'away'}`)
})

elements.memberList.addEventListener('click', (event) => {
  const found = findMember(event.target)
  const button = event.target instanceof Element
    ? event.target.closest<HTMLButtonElement>('button[data-action]')
    : null
  if (!found || !button) {
    return
  }

  const { member, row } = found
  if (button.dataset.action === 'edit-member') {
    openMemberEditor(member, row)
  }

  if (button.dataset.action === 'cancel-edit') {
    showMemberRow(member, row, EDIT_BUTTON)
  }

  if (button.dataset.action === 'remove-member') {
    const neighbor = row.nextElementSibling ?? row.previousElementSibling
    members = members.filter((candidate) => candidate.id !== member.id)
    row.remove()
    commitMembers(`${member.name} removed`)

    if (neighbor) {
      focusFirst(neighbor, `${EDIT_BUTTON}, form input`)
    } else {
      openAddMemberForm()
    }
  }
})

elements.memberList.addEventListener('keydown', (event) => {
  const found = findMember(event.target)
  if (event.key === 'Escape' && found?.row.querySelector('form')) {
    showMemberRow(found.member, found.row, EDIT_BUTTON)
  }
})

elements.memberList.addEventListener('submit', (event) => {
  event.preventDefault()

  const form = event.target
  const found = findMember(form)
  if (!found || !(form instanceof HTMLFormElement) || !form.reportValidity()) {
    return
  }

  const { member, row } = found
  Object.assign(member, readMemberForm(form))
  showMemberRow(member, row, EDIT_BUTTON)
  commitMembers(`${member.name} updated`)
})

elements.shuffleButton.addEventListener('click', () => {
  const presentMembers = members.filter((member) => member.isPresent)
  orderedMemberIds = shuffle(presentMembers).map((member) => member.id)
  renderOrder()
  announce('New speaking order generated')
})

elements.copyUrlButton.addEventListener('click', async () => {
  try {
    await copyText(currentShareUrl)
    showToast('Team URL copied')
  } catch {
    elements.shareUrl.focus()
    elements.shareUrl.select()
    showToast('Select the URL and copy it')
  }
})

elements.shareUrl.addEventListener('focus', () => elements.shareUrl.select())

elements.githubContextUrl.addEventListener('input', () => {
  elements.githubContextUrl.setCustomValidity('')
})

elements.githubContextForm.addEventListener('submit', (event) => {
  event.preventDefault()

  const value = elements.githubContextUrl.value.trim()
  const githubContext = parseGitHubContextInput(value)
  if (value && !githubContext) {
    elements.githubContextUrl.setCustomValidity(
      'Enter a GitHub repository or project path, such as owner/repository.',
    )
    elements.githubContextUrl.reportValidity()
    return
  }

  githubContextUrl = githubContext?.url ?? ''
  elements.githubContextUrl.value = formatGitHubContextInput(githubContextUrl)
  syncUrl()
  renderOrder()
  announce(githubContext ? `GitHub ${githubContext.kind} applied` : 'GitHub context removed')
  showToast(githubContext ? `GitHub ${githubContext.kind} applied` : 'GitHub context removed')
})

elements.copyOrderButton.addEventListener('click', async () => {
  if (!orderedMemberIds) {
    return
  }

  const memberById = new Map(members.map((member) => [member.id, member]))
  const lines = orderedMemberIds.flatMap((id, index) => {
    const member = memberById.get(id)
    if (!member) {
      return []
    }

    return [`${index + 1}. ${member.name}${member.github ? ` (@${member.github})` : ''}`]
  })

  try {
    await copyText(lines.join('\n'))
    showToast('Speaking order copied')
  } catch {
    showToast('Could not copy the order')
  }
})

elements.themeSelect.addEventListener('change', () => {
  const theme = elements.themeSelect.value
  if (theme === 'auto' || theme === 'light' || theme === 'dark') {
    applyTheme(theme)
  }
})

window.addEventListener('popstate', () => {
  members = readMembersFromUrl(new URL(window.location.href))
  githubContextUrl = readGitHubContextFromUrl(new URL(window.location.href))
  elements.githubContextUrl.value = formatGitHubContextInput(githubContextUrl)
  orderedMemberIds = null
  syncUrl()
  render()
})

elements.githubContextUrl.value = formatGitHubContextInput(githubContextUrl)
applyTheme(loadTheme())
syncUrl()
render()
