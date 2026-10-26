import { useSyncExternalStore } from 'react'

// Demo data lives in the browser only: shared by every demo screen, kept while
// you move between screens, and reset by a page reload. Nothing is saved.
const seeds = {}
const state = {}
const listeners = new Set()

export function defineDemo(key, make) { seeds[key] = make }

function read(key) {
  if (!(key in state)) state[key] = seeds[key]()
  return state[key]
}

function write(key, next) {
  state[key] = typeof next === 'function' ? next(read(key)) : next
  listeners.forEach(l => l())
}

const subscribe = l => { listeners.add(l); return () => listeners.delete(l) }

// const [links, setLinks] = useDemo('qlinks'); setLinks(list => list.filter(...))
export function useDemo(key) {
  const snapshot = () => read(key)
  const value = useSyncExternalStore(subscribe, snapshot, snapshot)
  return [value, next => write(key, next)]
}

let counter = 0
export const demoId = prefix => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`
