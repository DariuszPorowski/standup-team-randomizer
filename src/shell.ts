import { renderIcons } from './icons.ts'

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('App root was not found')
}

app.innerHTML = `
  <header class="app-header">
    <div class="app-header__inner">
      <div class="app-identity" aria-label="Standup team randomizer">
        <span class="app-identity__mark" aria-hidden="true">
          <i data-lucide="github"></i>
        </span>
        <span class="app-identity__name">Standup randomizer</span>
      </div>
      <label class="theme-control" for="theme-select">
        <i data-lucide="sun-moon"></i>
        <span class="sr-only">Color theme</span>
        <select class="form-select theme-control__select" id="theme-select" aria-label="Color theme">
          <option value="auto">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
    </div>
  </header>

  <main class="app-main" id="main-content" tabindex="-1">
    <h1 class="sr-only">Standup team randomizer</h1>

    <section class="workspace-settings" aria-label="Standup links">
      <div class="workspace-setting">
        <label class="workspace-setting__label" for="share-url">Shareable URL</label>
        <div class="url-control url-control--share">
          <span class="url-control__icon" aria-hidden="true">
            <i data-lucide="link-2"></i>
          </span>
          <input class="form-control url-control__input" id="share-url" type="url" readonly />
          <button class="btn url-control__button" id="copy-url-button" type="button">
            <i data-lucide="copy"></i>
            <span>Copy</span>
          </button>
        </div>
      </div>

      <form class="workspace-setting" id="github-context-form">
        <label class="workspace-setting__label" for="github-context-url">GitHub repository or project</label>
        <div class="url-control">
          <span class="url-control__icon" aria-hidden="true">
            <i data-lucide="github"></i>
          </span>
          <input
            class="form-control url-control__input"
            id="github-context-url"
            name="github-context-url"
            type="text"
            inputmode="text"
            autocomplete="off"
            placeholder="owner/repository"
            spellcheck="false"
          />
          <button class="btn url-control__button" type="submit">Apply</button>
        </div>
      </form>
    </section>

    <div class="workspace-grid">
      <section class="panel team-panel" aria-labelledby="team-heading">
        <header class="panel-header">
          <div class="panel-title">
            <h2 id="team-heading">Team</h2>
            <span class="Counter" id="team-count">0</span>
          </div>
          <button class="btn btn-sm" id="add-member-button" type="button">
            <i data-lucide="plus"></i>
            <span>Add member</span>
          </button>
        </header>

        <div id="add-member-region"></div>

        <div class="empty-state" id="member-empty" hidden>
          <span class="empty-state__icon" aria-hidden="true">
            <i data-lucide="user-plus"></i>
          </span>
          <strong>No team members</strong>
          <button class="btn btn-primary btn-sm" id="empty-add-member-button" type="button">
            <i data-lucide="plus"></i>
            <span>Add member</span>
          </button>
        </div>

        <ul class="member-list" id="member-list" aria-label="Team members"></ul>
      </section>

      <aside class="panel order-panel" aria-labelledby="order-heading">
        <header class="panel-header order-panel__header">
          <div class="panel-title">
            <h2 id="order-heading">Speaking order</h2>
            <span class="order-panel__meta" id="order-meta" hidden></span>
          </div>
          <div class="order-panel__tools">
            <button class="btn btn-sm icon-button" id="copy-order-button" type="button" title="Copy speaking order" aria-label="Copy speaking order" hidden>
              <i data-lucide="copy"></i>
            </button>
          </div>
        </header>

        <div class="order-content">
          <div class="empty-state order-empty" id="order-empty">
            <span class="empty-state__icon" aria-hidden="true">
              <i data-lucide="shuffle"></i>
            </span>
            <strong id="order-empty-text">No team members</strong>
          </div>
          <ol class="order-list" id="order-list" aria-label="Speaking order" hidden></ol>
        </div>

        <footer class="order-footer">
          <button class="btn btn-primary width-full" id="shuffle-button" type="button" disabled>
            <i data-lucide="shuffle"></i>
            <span id="shuffle-button-label">Shuffle order</span>
          </button>
        </footer>
      </aside>
    </div>
  </main>

  <footer class="app-footer">
    <div class="app-footer__inner">
      <a
        class="source-link"
        href="https://github.com/DariuszPorowski/standup-team-randomizer"
        target="_blank"
        rel="noopener noreferrer"
        title="View source on GitHub"
        aria-label="View source on GitHub"
      >
        <i data-lucide="github"></i>
      </a>
    </div>
  </footer>

  <section class="toast-stack" aria-label="Notifications">
    <div class="toast" id="undo-toast" hidden>
      <i data-lucide="check"></i>
      <span id="undo-toast-text"></span>
      <button class="toast__action" id="undo-button" type="button">Undo</button>
    </div>
    <div class="toast" id="toast" hidden>
      <i data-lucide="check"></i>
      <span id="toast-text"></span>
    </div>
  </section>
  <div class="sr-only" id="live-region" aria-live="polite"></div>
`

renderIcons(app)

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id)

  if (!(element instanceof HTMLElement)) {
    throw new Error(`Element #${id} was not found`)
  }

  return element as T
}

export const elements = {
  addMemberButton: getElement<HTMLButtonElement>('add-member-button'),
  addMemberRegion: getElement<HTMLDivElement>('add-member-region'),
  copyOrderButton: getElement<HTMLButtonElement>('copy-order-button'),
  copyUrlButton: getElement<HTMLButtonElement>('copy-url-button'),
  emptyAddMemberButton: getElement<HTMLButtonElement>('empty-add-member-button'),
  githubContextForm: getElement<HTMLFormElement>('github-context-form'),
  githubContextUrl: getElement<HTMLInputElement>('github-context-url'),
  liveRegion: getElement<HTMLDivElement>('live-region'),
  mainContent: getElement<HTMLElement>('main-content'),
  memberEmpty: getElement<HTMLDivElement>('member-empty'),
  memberList: getElement<HTMLUListElement>('member-list'),
  orderEmpty: getElement<HTMLDivElement>('order-empty'),
  orderEmptyText: getElement<HTMLElement>('order-empty-text'),
  orderList: getElement<HTMLOListElement>('order-list'),
  orderMeta: getElement<HTMLElement>('order-meta'),
  shareUrl: getElement<HTMLInputElement>('share-url'),
  shuffleButton: getElement<HTMLButtonElement>('shuffle-button'),
  shuffleButtonLabel: getElement<HTMLElement>('shuffle-button-label'),
  skipLink: getElement<HTMLAnchorElement>('skip-link'),
  teamCount: getElement<HTMLElement>('team-count'),
  themeSelect: getElement<HTMLSelectElement>('theme-select'),
  toast: getElement<HTMLElement>('toast'),
  toastText: getElement<HTMLElement>('toast-text'),
  undoButton: getElement<HTMLButtonElement>('undo-button'),
  undoToast: getElement<HTMLElement>('undo-toast'),
  undoToastText: getElement<HTMLElement>('undo-toast-text'),
}
