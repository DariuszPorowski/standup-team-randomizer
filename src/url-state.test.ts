import assert from 'node:assert/strict'
import test from 'node:test'

import type { AppState, TeamMember } from './app-state.ts'
import { readAppStateFromUrl, writeAppStateToUrl } from './url-state.ts'

const EMPTY_STATE: AppState = { githubContextUrl: '', members: [], order: null }

function readFragment(url: URL): URLSearchParams {
  return new URLSearchParams(url.hash.slice(1))
}

function withoutIds(members: readonly TeamMember[]): Array<Omit<TeamMember, 'id'>> {
  return members.map(({ id: _, ...member }) => member)
}

test('round-trips member details and attendance through the fragment', () => {
  const url = writeAppStateToUrl(new URL('https://example.test/tools/?keep=1#standup'), {
    ...EMPTY_STATE,
    members: [
      { id: 'local-only-1', name: 'Zoe, QA | Lead & 100% #1', github: '@octocat', isPresent: true },
      { id: 'local-only-2', name: 'Alice / Bob', github: '', isPresent: false },
    ],
  })

  assert.equal(url.search, '?keep=1')
  assert.deepEqual(readFragment(url).getAll('m'), [
    '["Zoe, QA | Lead & 100% #1","octocat"]',
    '["Alice / Bob","",0]',
  ])
  assert.deepEqual(withoutIds(readAppStateFromUrl(new URL(url.href)).members), [
    { name: 'Zoe, QA | Lead & 100% #1', github: 'octocat', isPresent: true },
    { name: 'Alice / Bob', github: '', isPresent: false },
  ])
})

test('reads older query links and moves their state to the fragment', () => {
  const oldUrl = new URL('https://example.test/?m=["Mona","octocat"]&gh=octocat/hello-world&keep=1#main-content')
  const state = readAppStateFromUrl(oldUrl)

  assert.deepEqual(withoutIds(state.members), [
    { name: 'Mona', github: 'octocat', isPresent: true },
  ])
  assert.equal(state.githubContextUrl, 'https://github.com/octocat/hello-world')

  const url = writeAppStateToUrl(oldUrl, state)
  assert.equal(url.search, '?keep=1')
  assert.deepEqual(
    withoutIds(readAppStateFromUrl(url).members),
    withoutIds(state.members),
  )
})

test('reads members when crypto.randomUUID is unavailable', () => {
  const descriptor = Object.getOwnPropertyDescriptor(crypto, 'randomUUID')
  Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined })

  try {
    const { members } = readAppStateFromUrl(new URL('https://example.test/#m=["Ada"]&m=["Grace"]'))

    assert.deepEqual(members.map(({ name }) => name), ['Ada', 'Grace'])
    assert.notEqual(members[0].id, members[1].id)
  } finally {
    if (descriptor) {
      Object.defineProperty(crypto, 'randomUUID', descriptor)
    } else {
      Reflect.deleteProperty(crypto, 'randomUUID')
    }
  }
})

test('ignores and removes long-form parameters', () => {
  const url = new URL(
    'https://example.test/?v=1&member=["Mona","octocat",1]&team=Alice&github=https://github.com/octocat/hello-world',
  )

  assert.deepEqual(readAppStateFromUrl(url), EMPTY_STATE)
  assert.equal(writeAppStateToUrl(url, EMPTY_STATE).href, 'https://example.test/')
})

test('removes app state when the team becomes empty', () => {
  const url = new URL('https://example.test/?keep=1#m=["Mona"]&gh=octocat/hello-world')

  assert.equal(writeAppStateToUrl(url, EMPTY_STATE).href, 'https://example.test/?keep=1')
})

test('round-trips a normalized GitHub context without team members', () => {
  const url = writeAppStateToUrl(new URL('https://example.test/'), {
    ...EMPTY_STATE,
    githubContextUrl: 'https://github.com/orgs/github/projects/4247/views/1/?query=old',
  })

  assert.equal(readFragment(url).get('gh'), 'orgs/github/projects/4247/views/1')
  assert.equal(
    readAppStateFromUrl(url).githubContextUrl,
    'https://github.com/orgs/github/projects/4247/views/1',
  )
})
