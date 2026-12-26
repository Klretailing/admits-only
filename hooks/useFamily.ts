import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useSession } from 'next-auth/react';
import type { FamilyStudent, MoneyDate, ParentTodo, Suggestion } from '../lib/family';

/* One copy of the family's data, shared by every parent page.

   Each page used to fetch the same thing on its own and show a full-page
   spinner every time. The first page loads it; the rest open instantly and
   refresh quietly in the background. The picked student is remembered on
   this device. */

interface FamilyData { students: FamilyStudent[]; todos: ParentTodo[]; money: MoneyDate[] }
interface Store { userId: string | null; state: 'loading' | 'ready' | 'error'; data: FamilyData; at: number; picked: string | null; notice: string }

const EMPTY: FamilyData = { students: [], todos: [], money: [] };
const START: Store = { userId: null, state: 'loading', data: EMPTY, at: 0, picked: null, notice: '' };
let store: Store = START;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();
const PICK_KEY = 'ao_family_student';

const set = (patch: Partial<Store>) => { store = { ...store, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

function load(userId: string): Promise<void> {
  if (inflight && store.userId === userId) return inflight;
  if (store.userId !== userId) {
    let picked: string | null = null;
    try { picked = localStorage.getItem(PICK_KEY); } catch { /* storage unavailable */ }
    set({ ...START, userId, picked });
  }
  const run = fetch('/api/parent/overview')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d) => {
      if (store.userId !== userId) return;
      set({ state: 'ready', at: Date.now(), data: { students: d.students || [], todos: d.todos || [], money: d.money || [] } });
    })
    .catch(() => { if (store.userId === userId && store.state !== 'ready') set({ state: 'error' }); })
    .finally(() => { inflight = null; });
  inflight = run;
  return run;
}

async function send(method: string, body: unknown): Promise<{ item?: ParentTodo }> {
  const res = await fetch('/api/parent/action-items', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'That did not save. Please try again.');
  return data;
}
const setTodos = (fn: (t: ParentTodo[]) => ParentTodo[]) => set({ data: { ...store.data, todos: fn(store.data.todos) } });

/* Each change shows at once and is put back if the server says no, so the
   list on screen is never something that wasn't saved. The reason goes in a
   page-level notice: a ticked row moves to another group, so a message kept
   inside the row would vanish with it. */
let noticeTimer: ReturnType<typeof setTimeout> | undefined;
function complain(e: unknown) {
  clearTimeout(noticeTimer);
  set({ notice: (e as Error).message || 'That did not save. Please try again.' });
  noticeTimer = setTimeout(() => set({ notice: '' }), 7000);
}
export const dismissNotice = () => { clearTimeout(noticeTimer); set({ notice: '' }); };
export const todoActions = {
  async add(t: { label: string; dueDate?: string | null; category?: string; schoolName?: string | null; studentId?: string | null }) {
    const { item } = await send('POST', t);
    if (item) setTodos((list) => [...list, item]);
  },
  async update(id: string, patch: Partial<Pick<ParentTodo, 'done' | 'label' | 'dueDate'>>) {
    const before = store.data.todos.find((t) => t.id === id);
    if (!before) return;
    setTodos((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    try { await send('PUT', { id, ...patch }); } catch (e) { setTodos((list) => list.map((t) => (t.id === id ? before : t))); complain(e); }
  },
  async remove(id: string) {
    const at = store.data.todos.findIndex((t) => t.id === id);
    if (at < 0) return;
    const gone = store.data.todos[at];
    setTodos((list) => list.filter((t) => t.id !== id));
    try { await send('DELETE', { id }); } catch (e) { setTodos((list) => [...list.slice(0, at), gone, ...list.slice(at)]); complain(e); }
  },
  addSuggestion(s: Suggestion, studentId: string | null) {
    return todoActions.add({ label: s.label, category: s.category, schoolName: s.schoolName, dueDate: s.dueDate, studentId });
  },
};

export interface Family {
  state: Store['state']; students: FamilyStudent[]; student: FamilyStudent | null;
  /** The parent's own items for this student, plus the ones for everyone. */
  todos: ParentTodo[]; money: MoneyDate[];
  /** Why the last change didn't save, shown by ParentPage. */
  notice: string;
  pick: (id: string) => void; reload: () => Promise<void>;
}

const mine = <T extends { studentId: string | null }>(list: T[], id: string | undefined) => list.filter((x) => !x.studentId || x.studentId === id);

export function useFamily(): Family {
  const { data: session, status } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id || null;
  const s = useSyncExternalStore(subscribe, () => store, () => START);

  useEffect(() => {
    if (status !== 'authenticated' || !userId) return;
    if (store.userId !== userId || store.state !== 'ready' || Date.now() - store.at > 30_000) load(userId);
    // A student ticking things off shows up when the parent comes back to the tab.
    const onFocus = () => { if (Date.now() - store.at > 60_000) load(userId); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [status, userId]);

  const pick = useCallback((id: string) => {
    try { localStorage.setItem(PICK_KEY, id); } catch { /* storage unavailable */ }
    set({ picked: id });
  }, []);
  const reload = useCallback(async () => {
    if (!userId) return;
    if (store.state === 'error') set({ state: 'loading' });
    await load(userId);
  }, [userId]);

  // Another account's data must never flash on screen after switching accounts.
  const own = s.userId && s.userId === userId;
  const students = own ? s.data.students : [];
  const student = students.find((x) => x.id === s.picked) || students[0] || null;
  return {
    state: own ? s.state : 'loading', students, student,
    todos: own ? mine(s.data.todos, student?.id) : [], money: own ? mine(s.data.money, student?.id) : [],
    notice: own ? s.notice : '', pick, reload,
  };
}
