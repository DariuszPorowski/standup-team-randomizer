import {
  formatDateStamp,
  membersInOrder,
  removeMember,
  restoreMember,
  shuffleOrder,
  toDateStamp,
  updateMember,
  withMembers,
  type AppState,
  type TeamMember,
} from './app-state.ts'
import { parseGitHubContext } from './github-links.ts'
import {
  createAddMemberForm,
  createMemberEditor,
  createMemberRow,
  createOrderItem,
} from './member-view.ts'
import { elements } from './shell.ts'
import {
  createMemberId,
  normalizeGitHubUsername,
  readAppStateFromUrl,
  writeAppStateToUrl,
} from './url-state.ts'

type Theme = 'auto' | 'light' | 'dark'

const THEME_STORAGE_KEY = 'standup-randomizer-theme'
const EDIT_BUTTON = '[data-action="edit-member"]'

let state: AppState = { githubContextUrl: '', members: [], order: null }
let currentShareUrl = window.location.href
let toastTimer: number | undefined
let undo: (() => void) | null = null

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
  const hasMembers = state.members.length > 0
  elements.memberList.hidden = !hasMembers
  elements.memberEmpty.hidden = hasMembers || isAddFormOpen
  elements.teamCount.textContent = String(state.members.length)
}

function renderMembers(): void {
  elements.memberList.replaceChildren(...state.members.map(createMemberRow))
  setAddMemberFormOpen(state.members.length === 0)
}

function findMember(target: EventTarget | null): { member: TeamMember, row: HTMLElement } | null {
  const row = target instanceof Element
    ? target.closest<HTMLElement>('[data-member-id]')
    : null
  const member = state.members.find((candidate) => candidate.id === row?.dataset.memberId)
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
  const presentCount = state.members.filter((member) => member.isPresent).length
  const { order } = state

  elements.shuffleButton.disabled = presentCount === 0
  elements.shuffleButtonLabel.textContent = order ? 'Shuffle again' : 'Shuffle order'
  elements.orderList.replaceChildren(...membersInOrder(state).map((member, index) => (
    createOrderItem(member, index, state.githubContextUrl)
  )))

  elements.orderList.hidden = !order
  elements.orderEmpty.hidden = Boolean(order)
  elements.copyOrderButton.hidden = !order
  elements.orderMeta.hidden = !order
  elements.orderMeta.textContent = order ? formatDateStamp(order.shuffledOn) : ''

  if (state.members.length === 0) {
    elements.orderEmptyText.textContent = 'No team members'
  } else if (presentCount === 0) {
    elements.orderEmptyText.textContent = 'No members present'
  } else {
    elements.orderEmptyText.textContent = `${presentCount} ready to shuffle`
  }
}

function syncUrl(): void {
  const nextUrl = writeAppStateToUrl(new URL(window.location.href), state)
  currentShareUrl = nextUrl.href
  elements.shareUrl.value = currentShareUrl

  try {
    window.history.replaceState(null, '', nextUrl.href)
  } catch {
    // The input still contains the canonical URL when history is unavailable.
  }
}

function announce(message: string): void {
  elements.liveRegion.textContent = ''
  window.setTimeout(() => {
    elements.liveRegion.textContent = message
  }, 0)
}

function showToast(message: string, onUndo: (() => void) | null = null): void {
  window.clearTimeout(toastTimer)
  undo = onUndo
  elements.toastText.textContent = message
  elements.toastUndo.hidden = !onUndo
  elements.toast.hidden = false
  window.requestAnimationFrame(() => elements.toast.classList.add('toast--visible'))
  toastTimer = window.setTimeout(hideToast, onUndo ? 8000 : 2200)
  announce(message)
}

function hideToast(): void {
  if (elements.toast.matches(':hover, :focus-within')) {
    toastTimer = window.setTimeout(hideToast, 1000)
    return
  }

  elements.toast.classList.remove('toast--visible')
  toastTimer = window.setTimeout(() => {
    elements.toast.hidden = true
  }, 160)
}

function commitState(nextState: AppState): void {
  state = nextState
  syncUrl()
  renderMemberSummary()
  renderOrder()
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
  if (!elements.addMemberRegion.hasChildNodes()) {
    setAddMemberFormOpen(true)
  }
  focusFirst(elements.addMemberRegion, 'input')
}

function undoRemoval(previous: AppState, member: TeamMember): void {
  const row = createMemberRow(member)
  const index = previous.members.findIndex((candidate) => candidate.id === member.id)
  elements.memberList.insertBefore(row, elements.memberList.children[index] ?? null)
  commitState(restoreMember(state, previous, member.id))
  focusFirst(row, EDIT_BUTTON)
  showToast(`${member.name} restored`)
}

function closeAddMemberForm(): void {
  setAddMemberFormOpen(false)
  const opener = state.members.length > 0 ? elements.addMemberButton : elements.emptyAddMemberButton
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
  elements.memberList.append(createMemberRow(member))
  commitState(withMembers(state, [...state.members, member]))
  announce(`${member.name} added`)
  closeAddMemberForm()
})

elements.memberList.addEventListener('change', (event) => {
  const checkbox = event.target
  const found = findMember(checkbox)
  if (!found || !(checkbox instanceof HTMLInputElement) || checkbox.type !== 'checkbox') {
    return
  }

  const { member, row } = found
  const changes = { isPresent: checkbox.checked }
  showMemberRow({ ...member, ...changes }, row, 'input[type="checkbox"]')
  commitState(updateMember(state, member.id, changes))
  announce(`${member.name} marked ${changes.isPresent ? 'present' : 'away'}`)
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
    row.remove()
    const previous = state
    commitState(removeMember(state, member.id))
    showToast(`${member.name} removed`, () => undoRemoval(previous, member))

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
  const changes = readMemberForm(form)
  showMemberRow({ ...member, ...changes }, row, EDIT_BUTTON)
  commitState(updateMember(state, member.id, changes))
  announce(`${changes.name} updated`)
})

elements.shuffleButton.addEventListener('click', () => {
  elements.orderList.classList.add('order-list--reveal')
  commitState(shuffleOrder(state, toDateStamp(new Date())))
  announce('New speaking order generated')
})

elements.toastUndo.addEventListener('click', () => undo?.())

elements.orderList.addEventListener('animationend', (event) => {
  if (event.target === elements.orderList.lastElementChild) {
    elements.orderList.classList.remove('order-list--reveal')
  }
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

  state = { ...state, githubContextUrl: githubContext?.url ?? '' }
  elements.githubContextUrl.value = formatGitHubContextInput(state.githubContextUrl)
  syncUrl()
  renderOrder()
  showToast(githubContext ? `GitHub ${githubContext.kind} applied` : 'GitHub context removed')
})

elements.copyOrderButton.addEventListener('click', async () => {
  const lines = membersInOrder(state).map((member, index) => (
    `${index + 1}. ${member.name}${member.github ? ` (@${member.github})` : ''}`
  ))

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

function loadStateFromUrl(): void {
  state = readAppStateFromUrl(new URL(window.location.href))
  elements.githubContextUrl.value = formatGitHubContextInput(state.githubContextUrl)
  undo = null
  elements.toastUndo.hidden = true
  syncUrl()
  renderMembers()
  renderOrder()
}

// Opening another team link in the same tab only changes the hash.
window.addEventListener('hashchange', loadStateFromUrl)

applyTheme(loadTheme())
loadStateFromUrl()
