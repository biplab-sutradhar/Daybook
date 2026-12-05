import { useCallback, useEffect, useRef, useState } from 'react';

import * as db from '../lib/db';
import { expiresAtFrom } from '../lib/demo';
import { clearLocalWorkspace, clearUserCache, purgeExpiredCaches, readCache, readLocalWorkspace, writeCache, writeLocalWorkspace } from '../lib/localCache';
import { canMarkTopPriority, nextStatus } from '../lib/tasks';
import { canTransitionTaskStatus, ensurePriority, validateGoalInput, validateNoteInput, validateTaskInput } from '../lib/validation';
import { removeById, replaceById } from '../lib/utils';
import { normalizeTags } from '../lib/notes';
import { cleanItems, entryPreview, entryText, makeId, topicDescendantIds, topicUpdatePayload, validateEntry, validateTopicTitle } from '../lib/topics';
import type {
  DailyLog,
  EntryInput,
  EntryPatch,
  Goal,
  GoalInput,
  GoalPatch,
  InboxInput,
  InboxItem,
  InboxPatch,
  Note,
  NoteInput,
  NotePatch,
  Profile,
  ReviewDraft,
  ReviewEntry,
  Task,
  TaskInput,
  TaskPatch,
  TaskStatus,
  Topic,
  TopicEntry,
  TopicEntryLink,
  TopicEntryLinkInput,
  TopicInput,
  TopicPatch,
} from '../lib/types';

export type WorkspaceController = ReturnType<typeof useWorkspace>;

const LOCAL_USER_ID = 'local-guest';

function localRecord<T extends object>(values: T): T & { id: string; user_id: string; created_at: string; updated_at: string } {
  const now = new Date().toISOString();
  return { ...values, id: makeId(), user_id: LOCAL_USER_ID, created_at: now, updated_at: now };
}

function upsertLog(logs: DailyLog[], saved: DailyLog) {
  return [saved, ...logs.filter((log) => log.entry_date !== saved.entry_date)].sort((left, right) => right.entry_date.localeCompare(left.entry_date));
}

function upsertReview(reviews: ReviewEntry[], saved: ReviewEntry) {
  return [
    saved,
    ...reviews.filter((entry) => !(entry.review_type === saved.review_type && entry.period_start === saved.period_start && entry.period_end === saved.period_end)),
  ];
}

function readInitialCache(userId: string | null) {
  if (!userId) return null;
  purgeExpiredCaches();
  return readCache(userId);
}

export function useWorkspace(userId: string | null, email: string | undefined, workspaceName: string, signedUpAt?: string) {
  const [seed] = useState(() => {
    if (userId) return readInitialCache(userId);
    const data = readLocalWorkspace();
    return data ? { data } : null;
  });
  const [profile, setProfile] = useState<Profile | null>(seed?.data.profile ?? null);
  const [tasks, setTasks] = useState<Task[]>(seed?.data.tasks ?? []);
  const [goals, setGoals] = useState<Goal[]>(seed?.data.goals ?? []);
  const [notes, setNotes] = useState<Note[]>(seed?.data.notes ?? []);
  const [inbox, setInbox] = useState<InboxItem[]>(seed?.data.inbox ?? []);
  const [logs, setLogs] = useState<DailyLog[]>(seed?.data.logs ?? []);
  const [reviews, setReviews] = useState<ReviewEntry[]>(seed?.data.reviews ?? []);
  const [topics, setTopics] = useState<Topic[]>(seed?.data.topics ?? []);
  const [entries, setEntries] = useState<TopicEntry[]>(seed?.data.entries ?? []);
  const [entryLinks, setEntryLinks] = useState<TopicEntryLink[]>(seed?.data.entryLinks ?? []);
  const [loading, setLoading] = useState(!seed && Boolean(userId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [canCache, setCanCache] = useState(Boolean(seed) || !userId);
  const signedUpFallback = useRef(signedUpAt ?? new Date().toISOString());
  const expiresAt = expiresAtFrom(signedUpAt ?? signedUpFallback.current);
  const cacheSuspended = useRef(false);
  const tasksRef = useRef(tasks);
  const goalsRef = useRef(goals);
  const topicsRef = useRef(topics);
  const entriesRef = useRef(entries);
  const entryLinksRef = useRef(entryLinks);
  tasksRef.current = tasks;
  goalsRef.current = goals;
  topicsRef.current = topics;
  entriesRef.current = entries;
  entryLinksRef.current = entryLinks;

  const applyData = useCallback((data: db.WorkspaceData) => {
    setProfile(data.profile);
    setTasks(data.tasks);
    setGoals(data.goals);
    setNotes(data.notes);
    setInbox(data.inbox);
    setLogs(data.logs);
    setReviews(data.reviews);
    setTopics(data.topics);
    setEntries(data.entries);
    setEntryLinks(data.entryLinks ?? []);
    setCanCache(true);
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) {
      const data = readLocalWorkspace();
      if (data) applyData(data);
      return;
    }
    setLoadError(null);
    const data = await db.fetchWorkspace();
    const nextProfile = await db.ensureProfile(userId, workspaceName, email);
    applyData({ ...data, profile: nextProfile });
  }, [applyData, email, userId, workspaceName]);

  useEffect(() => {
    if (!userId) return undefined;

    let active = true;
    const cached = readCache(userId);
    if (!cached) setLoading(true);
    setLoadError(null);

    void refresh()
      .catch((error: unknown) => {
        if (!active || cached) return;
        setLoadError(error instanceof Error ? error.message : 'Could not load your workspace.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refresh, userId]);

  const snapshot = useCallback((): db.WorkspaceData => ({
    profile, tasks, goals, notes, inbox, logs, reviews, topics, entries, entryLinks,
  }), [entries, entryLinks, goals, inbox, logs, notes, profile, reviews, tasks, topics]);

  const resumeCache = useCallback(() => {
    cacheSuspended.current = false;
  }, []);

  useEffect(() => {
    if (!canCache || cacheSuspended.current) return;
    const data = snapshot();
    if (userId) writeCache(userId, data, expiresAt);
    else writeLocalWorkspace(data);
  }, [canCache, expiresAt, snapshot, userId]);

  const clearDeviceCache = useCallback(() => {
    cacheSuspended.current = true;
    if (userId) {
      clearUserCache(userId);
      return;
    }

    clearLocalWorkspace();
    setProfile(null);
    setTasks([]);
    setGoals([]);
    setNotes([]);
    setInbox([]);
    setLogs([]);
    setReviews([]);
    setTopics([]);
    setEntries([]);
    setEntryLinks([]);
    tasksRef.current = [];
    goalsRef.current = [];
    topicsRef.current = [];
    entriesRef.current = [];
    entryLinksRef.current = [];
  }, [userId]);

  function assertGoal(goalId: string | null) {
    if (!goalId) return;
    const ownerId = userId ?? LOCAL_USER_ID;
    const goal = goalsRef.current.find((item) => item.id === goalId && item.user_id === ownerId);
    if (!goal) throw new Error('Choose a goal from your own workspace.');
  }

  const createTask = useCallback(async (input: TaskInput) => {
    resumeCache();
    const validation = validateTaskInput({ ...input, priority: ensurePriority(input.priority) });
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    assertGoal(input.goal_id);
    if (input.is_top_priority && !canMarkTopPriority(tasksRef.current, null)) {
      throw new Error('You can keep only three top priorities. Clear one before adding another.');
    }

    const normalizedInput = { ...input, priority: ensurePriority(input.priority) };
    const saved = userId
      ? await db.createTask(userId, normalizedInput)
      : localRecord({
        title: normalizedInput.title.trim(),
        description: normalizedInput.description.trim() || null,
        status: normalizedInput.status,
        priority: normalizedInput.priority,
        due_date: normalizedInput.due_date || null,
        goal_id: normalizedInput.goal_id,
        is_top_priority: normalizedInput.is_top_priority,
        completed_at: normalizedInput.status === 'completed' ? new Date().toISOString() : null,
      });
    setTasks((current) => [saved, ...current]);
    return saved;
  }, [resumeCache, userId]);

  const updateTask = useCallback(async (id: string, patch: TaskPatch) => {
    resumeCache();
    const currentTask = tasksRef.current.find((task) => task.id === id);
    if (!currentTask || currentTask.user_id !== (userId ?? LOCAL_USER_ID)) throw new Error('That task was not found in your workspace.');
    const validation = validateTaskInput({
      title: patch.title ?? currentTask.title,
      description: patch.description ?? currentTask.description ?? '',
      status: patch.status ?? currentTask.status,
      priority: patch.priority ?? currentTask.priority,
      due_date: patch.due_date ?? currentTask.due_date ?? '',
      goal_id: patch.goal_id ?? currentTask.goal_id,
      is_top_priority: patch.is_top_priority ?? currentTask.is_top_priority,
    });
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    if (patch.goal_id !== undefined) assertGoal(patch.goal_id);
    if (patch.status && !canTransitionTaskStatus(currentTask.status, patch.status)) {
      throw new Error('That status change is not allowed.');
    }
    if (patch.is_top_priority && !currentTask.is_top_priority && !canMarkTopPriority(tasksRef.current, id)) {
      throw new Error('You can keep only three top priorities. Clear one before adding another.');
    }

    const saved = userId
      ? await db.updateTask(id, patch)
      : { ...currentTask, ...patch, updated_at: new Date().toISOString() };
    setTasks((current) => replaceById(current, saved));
    return saved;
  }, [resumeCache, userId]);

  const setTaskStatus = useCallback(async (task: Task, status?: TaskStatus) => {
    resumeCache();
    const next = status ?? nextStatus(task.status);
    if (!canTransitionTaskStatus(task.status, next)) {
      throw new Error('That status change is not allowed. Reopen a completed task before moving it back to in progress.');
    }
    const previous = task;
    const completedAt = next === 'completed' ? task.completed_at ?? new Date().toISOString() : null;
    setTasks((current) => replaceById(current, { ...task, status: next, completed_at: completedAt }));

    try {
      const saved = userId
        ? await db.updateTask(task.id, { status: next, completed_at: completedAt })
        : { ...task, status: next, completed_at: completedAt, updated_at: new Date().toISOString() };
      setTasks((current) => replaceById(current, saved));
    } catch (error) {
      setTasks((current) => replaceById(current, previous));
      throw error;
    }
  }, [resumeCache, userId]);

  const deleteTask = useCallback(async (id: string) => {
    resumeCache();
    const previous = tasksRef.current;
    setTasks((current) => removeById(current, id));
    try {
      if (userId) await db.deleteTask(id);
    } catch (error) {
      setTasks(previous);
      throw error;
    }
  }, [resumeCache, userId]);

  const createGoal = useCallback(async (input: GoalInput) => {
    resumeCache();
    const validation = validateGoalInput(input);
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    const saved = userId
      ? await db.createGoal(userId, input)
      : localRecord({
        title: input.title.trim(),
        description: input.description.trim() || null,
        target_date: input.target_date || null,
        status: input.status,
      });
    setGoals((current) => [saved, ...current]);
    return saved;
  }, [resumeCache, userId]);

  const updateGoal = useCallback(async (id: string, patch: GoalPatch) => {
    resumeCache();
    const currentGoal = goalsRef.current.find((goal) => goal.id === id);
    if (!currentGoal || currentGoal.user_id !== (userId ?? LOCAL_USER_ID)) throw new Error('That goal was not found in your workspace.');
    const saved = userId
      ? await db.updateGoal(id, patch)
      : { ...currentGoal, ...patch, updated_at: new Date().toISOString() };
    setGoals((current) => replaceById(current, saved));
    return saved;
  }, [resumeCache, userId]);

  const deleteGoal = useCallback(async (id: string) => {
    resumeCache();
    if (userId) await db.deleteGoal(id);
    setGoals((current) => removeById(current, id));
    setTasks((current) => current.map((task) => (task.goal_id === id ? { ...task, goal_id: null } : task)));
  }, [resumeCache, userId]);

  const createNote = useCallback(async (input: NoteInput) => {
    resumeCache();
    const validation = validateNoteInput(input);
    if (!validation.valid) throw new Error(validation.errors.join(' '));
    const normalizedInput = { ...input, tags: normalizeTags(input.tags), title: input.title.trim() };
    const saved = userId
      ? await db.createNote(userId, normalizedInput)
      : localRecord({
        title: normalizedInput.title,
        content: normalizedInput.content,
        tags: normalizedInput.tags,
        is_favorite: normalizedInput.is_favorite,
      });
    setNotes((current) => [saved, ...current]);
    return saved;
  }, [resumeCache, userId]);

  const updateNote = useCallback(async (id: string, patch: NotePatch) => {
    resumeCache();
    const currentNote = notes.find((note) => note.id === id);
    if (!currentNote) throw new Error('That note was not found in your workspace.');
    const saved = userId
      ? await db.updateNote(id, patch)
      : { ...currentNote, ...patch, updated_at: new Date().toISOString() };
    setNotes((current) => replaceById(current, saved).sort((left, right) => right.updated_at.localeCompare(left.updated_at)));
    return saved;
  }, [notes, resumeCache, userId]);

  const deleteNote = useCallback(async (id: string) => {
    resumeCache();
    if (userId) await db.deleteNote(id);
    setNotes((current) => removeById(current, id));
  }, [resumeCache, userId]);

  const createInboxItem = useCallback(async (input: InboxInput) => {
    resumeCache();
    if (!input.title.trim()) throw new Error('Write something before saving.');
    const saved = userId
      ? await db.createInboxItem(userId, input)
      : localRecord({
        title: input.title.trim(),
        content: input.content.trim() || null,
        item_type: input.item_type,
        is_archived: false,
      });
    setInbox((current) => [saved, ...current]);
    return saved;
  }, [resumeCache, userId]);

  const updateInboxItem = useCallback(async (id: string, patch: InboxPatch) => {
    resumeCache();
    const currentItem = inbox.find((item) => item.id === id);
    if (!currentItem) throw new Error('That capture was not found in your workspace.');
    if (patch.title !== undefined && !patch.title.trim()) throw new Error('A capture needs some text.');
    const saved = userId
      ? await db.updateInboxItem(id, patch)
      : {
        ...currentItem,
        ...patch,
        title: patch.title?.trim() ?? currentItem.title,
        content: patch.content?.trim() || (patch.content === undefined ? currentItem.content : null),
        updated_at: new Date().toISOString(),
      };
    setInbox((current) => replaceById(current, saved));
    return saved;
  }, [inbox, resumeCache, userId]);

  const deleteInboxItem = useCallback(async (id: string) => {
    resumeCache();
    if (userId) await db.deleteInboxItem(id);
    setInbox((current) => removeById(current, id));
  }, [resumeCache, userId]);

  const convertInboxToTask = useCallback(async (item: InboxItem) => {
    const task = await createTask({
      title: item.title,
      description: item.content ?? '',
      status: 'todo',
      priority: 'normal',
      due_date: '',
      goal_id: null,
      is_top_priority: false,
    });
    try {
      await updateInboxItem(item.id, { is_archived: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not archive the capture.';
      throw new Error(`${message} The task was still created.`);
    }
    return task;
  }, [createTask, updateInboxItem]);

  const bumpTopic = useCallback((topicId: string | null, at: string) => {
    if (!topicId) return;
    const atTime = new Date(at).getTime();
    setTopics((current) => current.map((topic) => (topic.id === topicId && new Date(topic.last_activity_at).getTime() < atTime ? { ...topic, last_activity_at: at } : topic)));
  }, []);

  const createTopic = useCallback(async (input: TopicInput) => {
    resumeCache();
    const title = validateTopicTitle(input.title);
    if (input.parent_topic_id && !topicsRef.current.some((topic) => topic.id === input.parent_topic_id)) {
      throw new Error('Choose a parent page from your own workspace.');
    }
    const saved = userId
      ? await db.createTopic(userId, input)
      : localRecord({
        title,
        parent_topic_id: input.parent_topic_id ?? null,
        left_off: input.left_off ?? '',
        status: input.status ?? 'active',
        is_pinned: false,
        last_activity_at: new Date().toISOString(),
        source_note_id: null,
      });
    // Callers may add an entry to the new topic before the next render.
    topicsRef.current = [saved, ...topicsRef.current];
    setTopics((current) => [saved, ...current]);
    return saved;
  }, [resumeCache, userId]);

  const updateTopic = useCallback(async (id: string, patch: TopicPatch) => {
    resumeCache();
    const current = topicsRef.current.find((topic) => topic.id === id);
    if (!current) throw new Error('That topic was not found in your workspace.');
    if (patch.parent_topic_id !== undefined && patch.parent_topic_id !== null) {
      if (!topicsRef.current.some((topic) => topic.id === patch.parent_topic_id)) {
        throw new Error('Choose a parent page from your own workspace.');
      }
      if (patch.parent_topic_id === id || topicDescendantIds(topicsRef.current, id).has(patch.parent_topic_id)) {
        throw new Error('A page cannot be moved inside itself or one of its own subpages.');
      }
    }
    const saved = userId
      ? await db.updateTopic(id, patch)
      : { ...current, ...topicUpdatePayload(patch) };
    topicsRef.current = topicsRef.current.map((topic) => topic.id === id ? saved : topic);
    setTopics((current) => replaceById(current, saved));
    return saved;
  }, [resumeCache, userId]);

  const deleteTopic = useCallback(async (id: string) => {
    resumeCache();
    if (topicsRef.current.some((topic) => topic.parent_topic_id === id)) {
      throw new Error('Move or delete this page’s subpages before deleting it.');
    }
    const deletedEntryIds = new Set(entriesRef.current.filter((entry) => entry.topic_id === id).map((entry) => entry.id));
    const previews = new Map(entriesRef.current.filter((entry) => deletedEntryIds.has(entry.id)).map((entry) => [entry.id, entryPreview(entry)]));
    if (userId) await db.deleteTopic(id);
    topicsRef.current = removeById(topicsRef.current, id);
    setTopics((current) => removeById(current, id));
    setEntries((current) => current.filter((entry) => entry.topic_id !== id));
    const remainingLinks = entryLinksRef.current
      .filter((link) => !deletedEntryIds.has(link.source_entry_id))
      .map((link) => link.target_entry_id && deletedEntryIds.has(link.target_entry_id)
        ? { ...link, target_entry_id: null, target_preview: previews.get(link.target_entry_id) ?? 'Deleted note' }
        : link);
    entryLinksRef.current = remainingLinks;
    setEntryLinks(remainingLinks);
  }, [resumeCache, userId]);

  const createEntry = useCallback(async (input: EntryInput) => {
    resumeCache();
    validateEntry(input);
    if (input.topic_id && !topicsRef.current.some((topic) => topic.id === input.topic_id)) {
      throw new Error('That topic was not found. Pick another one.');
    }
    const saved = userId
      ? await db.createEntry(userId, input)
      : localRecord({
        topic_id: input.topic_id,
        kind: input.kind,
        content: input.content.trim(),
        items: cleanItems(input.items),
      });
    setEntries((current) => [...current, saved]);
    bumpTopic(saved.topic_id, saved.updated_at);
    return saved;
  }, [bumpTopic, resumeCache, userId]);

  const updateEntry = useCallback(async (id: string, patch: EntryPatch) => {
    resumeCache();
    const previous = entriesRef.current.find((entry) => entry.id === id);
    if (!previous) throw new Error('That note was not found.');
    const optimistic: TopicEntry = { ...previous, ...patch };
    validateEntry(optimistic);
    setEntries((current) => replaceById(current, optimistic));
    try {
      const saved = userId
        ? await db.updateEntry(id, patch)
        : { ...optimistic, items: patch.items ? cleanItems(patch.items) : optimistic.items, updated_at: new Date().toISOString() };
      setEntries((current) => replaceById(current, saved));
      bumpTopic(saved.topic_id, saved.updated_at);
      return saved;
    } catch (error) {
      setEntries((current) => replaceById(current, previous));
      throw error;
    }
  }, [bumpTopic, resumeCache, userId]);

  const deleteEntry = useCallback(async (id: string) => {
    resumeCache();
    const previous = entriesRef.current;
    const target = previous.find((entry) => entry.id === id);
    if (!target) throw new Error('That note was not found.');
    const preview = entryPreview(target);
    const previousLinks = entryLinksRef.current;
    const nextLinks = previousLinks
      .filter((link) => link.source_entry_id !== id)
      .map((link) => link.target_entry_id === id
        ? { ...link, target_entry_id: null, target_preview: preview }
        : link);
    setEntries((current) => removeById(current, id));
    entryLinksRef.current = nextLinks;
    setEntryLinks(nextLinks);
    try {
      if (userId) await db.deleteEntry(id);
    } catch (error) {
      setEntries(previous);
      setEntryLinks(previousLinks);
      throw error;
    }
  }, [resumeCache, userId]);

  const createEntryLink = useCallback(async (sourceEntryId: string, targetEntryId: string) => {
    resumeCache();
    const entries = entriesRef.current;
    const source = entries.find((entry) => entry.id === sourceEntryId);
    const target = entries.find((entry) => entry.id === targetEntryId);
    if (!source || !target) throw new Error('Choose notes from your own workspace.');
    if (sourceEntryId === targetEntryId) throw new Error('A note cannot link to itself.');
    if (entryLinksRef.current.some((link) => link.source_entry_id === sourceEntryId && link.target_entry_id === targetEntryId)) {
      throw new Error('These notes are already linked.');
    }
    const input: TopicEntryLinkInput = {
      source_entry_id: sourceEntryId,
      target_entry_id: targetEntryId,
      target_preview: entryPreview(target),
    };
    const saved = userId
      ? await db.createEntryLink(userId, input)
      : localRecord(input);
    entryLinksRef.current = [...entryLinksRef.current, saved];
    setEntryLinks(entryLinksRef.current);
    return saved;
  }, [resumeCache, userId]);

  const deleteEntryLink = useCallback(async (id: string) => {
    resumeCache();
    const previous = entryLinksRef.current;
    const next = previous.filter((link) => link.id !== id);
    entryLinksRef.current = next;
    setEntryLinks(next);
    try {
      if (userId) await db.deleteEntryLink(id);
    } catch (error) {
      entryLinksRef.current = previous;
      setEntryLinks(previous);
      throw error;
    }
  }, [resumeCache, userId]);

  const moveEntry = useCallback(async (id: string, topicId: string | null) => {
    return updateEntry(id, { topic_id: topicId });
  }, [updateEntry]);

  const convertEntryToTask = useCallback(async (entry: TopicEntry) => {
    const text = entryText(entry).trim();
    const [firstLine, ...rest] = text.split('\n');
    return createTask({
      title: (firstLine ?? '').trim().slice(0, 200) || 'Follow up',
      description: rest.join('\n').trim(),
      status: 'todo',
      priority: 'normal',
      due_date: '',
      goal_id: null,
      is_top_priority: false,
    });
  }, [createTask]);

  const convertInboxToNote = useCallback(async (item: InboxItem) => {
    const entry = await createEntry({
      topic_id: null,
      kind: 'text',
      content: [item.title, item.content ?? ''].filter((part) => part.trim()).join('\n\n'),
      items: [],
    });
    try {
      await updateInboxItem(item.id, { is_archived: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not archive the capture.';
      throw new Error(`${message} The note was still created.`);
    }
    return entry;
  }, [createEntry, updateInboxItem]);

  const convertInboxToGoal = useCallback(async (item: InboxItem) => {
    const goal = await createGoal({
      title: item.title,
      description: item.content ?? '',
      target_date: '',
      status: 'active',
    });
    try {
      await updateInboxItem(item.id, { is_archived: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not archive the capture.';
      throw new Error(`${message} The goal was still created.`);
    }
    return goal;
  }, [createGoal, updateInboxItem]);

  const convertNoteToTask = useCallback(async (note: Note) => {
    return createTask({
      title: note.title,
      description: note.content,
      status: 'todo',
      priority: 'normal',
      due_date: '',
      goal_id: null,
      is_top_priority: false,
    });
  }, [createTask]);

  const saveDailyLog = useCallback(async (entryDate: string, content: string) => {
    resumeCache();
    const saved = userId
      ? await db.saveDailyLog(userId, entryDate, content)
      : (() => {
        const existing = logs.find((log) => log.entry_date === entryDate);
        const now = new Date().toISOString();
        return existing
          ? { ...existing, content, updated_at: now }
          : { ...localRecord({ entry_date: entryDate, content }) };
      })();
    setLogs((current) => upsertLog(current, saved));
  }, [logs, resumeCache, userId]);

  const saveReview = useCallback(async (draft: ReviewDraft) => {
    resumeCache();
    const saved = userId
      ? await db.saveReview(userId, draft)
      : (() => {
        const existing = reviews.find((entry) => entry.review_type === draft.review_type && entry.period_start === draft.period_start && entry.period_end === draft.period_end);
        const values = {
          review_type: draft.review_type,
          period_start: draft.period_start,
          period_end: draft.period_end,
          went_well: draft.went_well.trim() || null,
          lessons_learned: draft.lessons_learned.trim() || null,
          improvements: draft.improvements.trim() || null,
          next_focus: draft.next_focus.trim() || null,
        };
        return existing
          ? { ...existing, ...values, updated_at: new Date().toISOString() }
          : localRecord(values);
      })();
    setReviews((current) => upsertReview(current, saved));
  }, [resumeCache, reviews, userId]);

  const exportSnapshot = useCallback(async () => {
    if (!userId) return snapshot();
    const data = await db.fetchWorkspace();
    applyData(data);
    return data;
  }, [applyData, snapshot, userId]);

  return {
    profile,
    tasks,
    goals,
    notes,
    inbox,
    logs,
    reviews,
    topics,
    entries,
    entryLinks,
    loading,
    loadError,
    refresh,
    createTask,
    updateTask,
    setTaskStatus,
    deleteTask,
    createGoal,
    updateGoal,
    deleteGoal,
    createNote,
    updateNote,
    deleteNote,
    createInboxItem,
    updateInboxItem,
    deleteInboxItem,
    convertInboxToTask,
    convertInboxToNote,
    convertInboxToGoal,
    convertNoteToTask,
    createTopic,
    updateTopic,
    deleteTopic,
    createEntry,
    updateEntry,
    deleteEntry,
    createEntryLink,
    deleteEntryLink,
    moveEntry,
    convertEntryToTask,
    saveDailyLog,
    saveReview,
    exportSnapshot,
    clearDeviceCache,
  };
}
