import test from 'node:test'
import assert from 'node:assert/strict'
import { anonymousName, friendCandidates, friendTarget, importChanges, previewList } from '../src/importList.ts'
import { encodeList, shareLink } from '../src/share.ts'
import { concerts } from '../src/events/index.ts'
import { useSelection } from '../src/useSelection.ts'

const [hk, kobe] = concerts
const original = { '4': 1, '5': 1 }
const edited = { '5': 1, '6': 1 }

test('the add page can preview a local token or a link from another event', () => {
  const token = encodeList(hk, original, '小灯')
  const local = previewList(token, concerts, hk)
  assert.equal(local.source, '小灯')
  assert.deepEqual(local.selection.snapshot.value, original)
  assert.throws(() => previewList(token, concerts, kobe), /校验失败/)
  const link = shareLink('https://example.org/', hk, original)
  const other = previewList(link, concerts, kobe)
  assert.equal(other.concert, hk)
  assert.equal(other.source, anonymousName(hk.id, original))
  assert.deepEqual(other.selection.snapshot.value, original)
})

test('preview rejects malformed tokens and quantities exceeding the catalog limit', () => {
  assert.throws(() => previewList('BAD', concerts, hk), /无效/)
  assert.throws(() => previewList(encodeList(hk, { '1-box': 255 }), concerts, hk), /限购/)
})

function friend(name, quantities, source) {
  const selection = useSelection(hk.products)
  assert.ok(selection.restore(quantities))
  return { id: name + '-id', name, source, selection }
}

test('anonymous display names are stable across link versions, ordering and reopening', () => {
  const quantities = { '12-1': 1, '12-4': 2 }
  const hint = anonymousName(hk.id, quantities)
  assert.match(hint, /^朋友 [A-Z0-9]{5}$/)
  assert.equal(anonymousName(hk.id, { '12-4': 2, '12-1': 1 }), hint)
  assert.notEqual(anonymousName(kobe.id, quantities), hint)
  assert.notEqual(anonymousName(hk.id, { ...quantities, '12-4': 1 }), hint)
})

test('anonymous reopens follow an edited alias and never match an unrelated order by quantity alone', () => {
  const hint = anonymousName(hk.id, original)
  const renamed = friend('小灯', edited, hint)
  const manual = friend('立希', original)
  const named = friend('爱音', original, '爱音')
  assert.equal(friendTarget([manual, named], hint), '')
  assert.equal(friendTarget([manual, named, renamed], hint), renamed.id)
  assert.equal(friendTarget([renamed], anonymousName(hk.id, edited)), '')
})

test('named resends follow the original name after a local rename without conflating different people', () => {
  const aliased = friend('小灯', original, '灯')
  const other = friend('爱音', edited, '爱音')
  assert.equal(friendTarget([aliased, other], '灯'), aliased.id)
  assert.equal(friendTarget([aliased, other], '爱音'), other.id)
  assert.equal(friendTarget([aliased, other], '立希'), '')
})

test('multiple matches by sender or nickname always require choosing a friend, even for identical lists', () => {
  const aliased = friend('小灯', original, '灯')
  const local = friend('灯', edited)
  const copy = friend('灯-2', original, '灯')
  const other = friend('海', original)
  assert.deepEqual(friendCandidates([aliased, other, local], '灯'), [aliased, local])
  assert.equal(friendTarget([aliased, local], '灯'), null)
  assert.equal(friendTarget([copy, aliased], '灯'), null)
})

test('changes show additions, removals and quantity edits per variant in catalog order', () => {
  const changes = importChanges(kobe.products,
    { '4': 1, '5-1': 2, '6-pack': 3 }, { '4': 1, '5-1': 1, '5-2': 2, '6-box': 1 })
  assert.deepEqual(changes.map(c => [c.variant.id, c.previous, c.count, c.delta]), [
    ['5-1', 2, 1, -1], ['5-2', 0, 2, 2], ['6-pack', 3, 0, -3], ['6-box', 0, 1, 1],
  ])
  assert.deepEqual(importChanges(hk.products, original, original), [])
})
