import assert from 'node:assert/strict'
import test from 'node:test'

import {
  membersInOrder,
  removeMember,
  restoreMember,
  shuffleOrder,
  toDateStamp,
  updateMember,
  withMembers,
  type AppState,
} from './app-state.ts'

function createState(): AppState {
  return {
    githubContextUrl: '',
    members: ['Ada', 'Grace', 'Linus'].map((name) => ({
      id: name.toLowerCase(),
      name,
      github: '',
      isPresent: true,
    })),
    order: { memberIds: ['linus', 'ada', 'grace'], shuffledOn: '2026-12-29' },
  }
}

function orderedNames(state: AppState): string[] {
  return membersInOrder(state).map((member) => member.name)
}

test('keeps the rest of the order when someone leaves and appends them on return', () => {
  const away = updateMember(createState(), 'ada', { isPresent: false })
  assert.deepEqual(orderedNames(away), ['Linus', 'Grace'])

  const back = updateMember(away, 'ada', { isPresent: true })
  assert.deepEqual(orderedNames(back), ['Linus', 'Grace', 'Ada'])
  assert.equal(back.order?.shuffledOn, '2026-12-29')
})

test('keeps the order when a member is renamed, added, or removed', () => {
  const renamed = updateMember(createState(), 'ada', { name: 'Ada L' })
  assert.deepEqual(orderedNames(renamed), ['Linus', 'Ada L', 'Grace'])

  const added = withMembers(renamed, [
    ...renamed.members,
    { id: 'mona', name: 'Mona', github: '', isPresent: true },
  ])
  assert.deepEqual(orderedNames(added), ['Linus', 'Ada L', 'Grace', 'Mona'])
  assert.deepEqual(orderedNames(removeMember(added, 'linus')), ['Ada L', 'Grace', 'Mona'])
})

test('restores a removed member in place without losing later changes', () => {
  const previous = createState()
  const changed = updateMember(removeMember(previous, 'ada'), 'grace', { name: 'Grace H' })
  const restored = restoreMember(changed, previous, 'ada')

  assert.deepEqual(restored.members.map(({ name }) => name), ['Ada', 'Grace H', 'Linus'])
  assert.deepEqual(orderedNames(restored), ['Linus', 'Ada', 'Grace H'])
})

test('restores the order when the last present member comes back', () => {
  const previous = shuffleOrder(
    withMembers(createState(), createState().members.slice(0, 1)),
    '2026-12-29',
  )
  const restored = restoreMember(removeMember(previous, 'ada'), previous, 'ada')

  assert.deepEqual(restored, previous)
})

test('clears the order when nobody is present', () => {
  const state = ['ada', 'grace', 'linus'].reduce(
    (current, id) => updateMember(current, id, { isPresent: false }),
    createState(),
  )

  assert.equal(state.order, null)
  assert.equal(shuffleOrder(state, '2026-12-30').order, null)
})

test('shuffles only the members who are present', () => {
  const state = shuffleOrder(
    updateMember({ ...createState(), order: null }, 'grace', { isPresent: false }),
    '2026-12-30',
    () => 0,
  )

  assert.deepEqual(state.order, { memberIds: ['linus', 'ada'], shuffledOn: '2026-12-30' })
})

test('stamps orders with the local calendar date', () => {
  assert.equal(toDateStamp(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
})
