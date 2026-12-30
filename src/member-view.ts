import {
  createGitHubWorkUrl,
  GITHUB_USERNAME_PATTERN,
  parseGitHubContext,
} from './github-links.ts'
import { createIcon, type IconName } from './icons.ts'
import type { TeamMember } from './url-state.ts'

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || '?'
}

function createGitHubLink(member: TeamMember, githubContextUrl: string): HTMLAnchorElement {
  const context = parseGitHubContext(githubContextUrl)
  const link = document.createElement('a')
  link.href = createGitHubWorkUrl(member.github, githubContextUrl)
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.title = context?.kind === 'repository'
    ? `Open issues assigned to @${member.github}`
    : context?.kind === 'project'
      ? `Open project items assigned to @${member.github}`
      : `Open @${member.github} on GitHub`
  return link
}

function createAvatar(
  member: TeamMember,
  size: 'small' | 'medium',
  githubContextUrl: string,
): HTMLElement {
  const avatar = document.createElement('span')
  avatar.className = `member-avatar member-avatar--${size}`
  avatar.textContent = initialsFor(member.name)
  avatar.setAttribute('aria-hidden', 'true')

  if (!member.github) {
    return avatar
  }

  const image = document.createElement('img')
  const pixelSize = size === 'small' ? 56 : 80
  image.src = `https://github.com/${encodeURIComponent(member.github)}.png?size=${pixelSize}`
  image.alt = ''
  image.loading = 'lazy'
  image.referrerPolicy = 'no-referrer'
  image.addEventListener('error', () => image.remove(), { once: true })
  avatar.append(image)

  const link = createGitHubLink(member, githubContextUrl)
  link.className = 'member-avatar-link'
  link.setAttribute('aria-label', link.title)
  link.append(avatar)
  return link
}

function createIconButton(
  iconName: IconName,
  label: string,
  action: string,
  danger = false,
): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `btn btn-sm icon-button${danger ? ' icon-button--danger' : ''}`
  button.dataset.action = action
  button.title = label
  button.setAttribute('aria-label', label)
  button.append(createIcon(iconName))
  return button
}

function createPresenceToggle(member: TeamMember): HTMLElement {
  const label = document.createElement('label')
  label.className = 'presence-toggle'
  label.title = member.isPresent ? 'Included in standup' : 'Excluded from standup'

  const checkbox = document.createElement('input')
  checkbox.type = 'checkbox'
  checkbox.checked = member.isPresent
  checkbox.dataset.action = 'toggle-presence'
  checkbox.setAttribute(
    'aria-label',
    `${member.isPresent ? 'Exclude' : 'Include'} ${member.name} ${member.isPresent ? 'from' : 'in'} standup`,
  )

  label.append(checkbox)
  return label
}

function createMemberDetails(member: TeamMember, githubContextUrl: string): HTMLElement {
  const details = document.createElement('div')
  details.className = 'member-details'

  const name = document.createElement('strong')
  name.className = 'member-name'
  name.textContent = member.name
  details.append(name)

  if (member.github) {
    const profile = createGitHubLink(member, githubContextUrl)
    profile.className = 'member-github'
    profile.textContent = `@${member.github}`
    details.append(profile)
  } else {
    const noProfile = document.createElement('span')
    noProfile.className = 'member-github member-github--empty'
    noProfile.textContent = 'No GitHub username'
    details.append(noProfile)
  }

  return details
}

export function createMemberRow(member: TeamMember): HTMLLIElement {
  const row = document.createElement('li')
  row.className = `member-row${member.isPresent ? '' : ' member-row--absent'}`
  row.dataset.memberId = member.id

  const identity = document.createElement('div')
  identity.className = 'member-identity'
  identity.append(createAvatar(member, 'medium', ''), createMemberDetails(member, ''))

  const actions = document.createElement('div')
  actions.className = 'member-actions'

  if (!member.isPresent) {
    const status = document.createElement('span')
    status.className = 'Label member-status'
    status.textContent = 'Away'
    actions.append(status)
  }

  actions.append(
    createIconButton('pencil', `Edit ${member.name}`, 'edit-member'),
    createIconButton('trash-2', `Remove ${member.name}`, 'remove-member', true),
  )

  row.append(createPresenceToggle(member), identity, actions)
  return row
}

export function createMemberEditor(member: TeamMember): HTMLLIElement {
  const row = document.createElement('li')
  row.className = 'member-row member-row--editing'
  row.dataset.memberId = member.id

  const spacer = document.createElement('span')
  spacer.className = 'presence-spacer'
  spacer.setAttribute('aria-hidden', 'true')

  const form = document.createElement('form')
  form.className = 'member-edit-form'
  form.dataset.memberId = member.id

  const fields = document.createElement('div')
  fields.className = 'member-form__fields member-edit-form__fields'

  const nameField = createTextField({
    id: `edit-name-${member.id}`,
    label: 'Name',
    name: 'name',
    placeholder: 'Display name',
    required: true,
    value: member.name,
  })
  const githubField = createTextField({
    id: `edit-github-${member.id}`,
    label: 'GitHub username',
    name: 'github',
    placeholder: 'octocat',
    value: member.github,
    github: true,
  })
  fields.append(nameField, githubField)

  const actions = document.createElement('div')
  actions.className = 'member-edit-form__actions'

  const saveButton = document.createElement('button')
  saveButton.type = 'submit'
  saveButton.className = 'btn btn-primary btn-sm'
  saveButton.textContent = 'Save'

  const cancelButton = createIconButton('x', 'Cancel editing', 'cancel-edit')
  actions.append(saveButton, cancelButton)
  form.append(fields, actions)
  row.append(spacer, form)

  return row
}

interface TextFieldOptions {
  id: string
  label: string
  name: string
  placeholder: string
  value?: string
  required?: boolean
  github?: boolean
}

function createTextField(options: TextFieldOptions): HTMLLabelElement {
  const field = document.createElement('label')
  field.className = 'member-form__field'
  field.htmlFor = options.id

  const label = document.createElement('span')
  label.className = 'member-form__label'
  label.textContent = options.label

  const input = document.createElement('input')
  input.className = 'form-control width-full'
  input.id = options.id
  input.name = options.name
  input.placeholder = options.placeholder
  input.value = options.value ?? ''
  input.required = options.required ?? false

  if (options.github) {
    input.autocapitalize = 'none'
    input.autocomplete = 'off'
    input.maxLength = 40
    input.pattern = GITHUB_USERNAME_PATTERN
    input.spellcheck = false
    input.title = 'Use a valid GitHub username, with or without @'
  } else {
    input.autocomplete = 'name'
    input.maxLength = 80
  }

  field.append(label, input)
  return field
}

export function createAddMemberForm(): HTMLFormElement {
  const form = document.createElement('form')
  form.className = 'member-form'
  form.id = 'add-member-form'

  const heading = document.createElement('h3')
  heading.className = 'member-form__heading'
  heading.textContent = 'New member'

  const fields = document.createElement('div')
  fields.className = 'member-form__fields'
  fields.append(
    createTextField({
      id: 'new-member-name',
      label: 'Name',
      name: 'name',
      placeholder: 'Mona Lisa',
      required: true,
    }),
    createTextField({
      id: 'new-member-github',
      label: 'GitHub username',
      name: 'github',
      placeholder: 'octocat',
      github: true,
    }),
  )

  const actions = document.createElement('div')
  actions.className = 'member-form__actions'

  const submitButton = document.createElement('button')
  submitButton.type = 'submit'
  submitButton.className = 'btn btn-primary'
  submitButton.append(createIcon('plus'), document.createTextNode('Add member'))

  const cancelButton = document.createElement('button')
  cancelButton.type = 'button'
  cancelButton.className = 'btn'
  cancelButton.dataset.action = 'cancel-add'
  cancelButton.textContent = 'Cancel'

  actions.append(submitButton, cancelButton)
  form.append(heading, fields, actions)
  return form
}

export function createOrderItem(
  member: TeamMember,
  index: number,
  githubContextUrl: string,
): HTMLLIElement {
  const item = document.createElement('li')
  item.className = 'order-item'
  item.style.setProperty('--order-index', String(index))

  const position = document.createElement('span')
  position.className = 'order-item__position'
  position.textContent = String(index + 1)

  const identity = document.createElement('div')
  identity.className = 'order-item__identity'
  identity.append(
    createAvatar(member, 'small', githubContextUrl),
    createMemberDetails(member, githubContextUrl),
  )
  item.append(position, identity)
  return item
}
