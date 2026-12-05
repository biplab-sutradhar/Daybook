/** @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { readLocalWorkspace } from '../lib/localCache';
import { useWorkspace } from './useWorkspace';

describe('guest workspace', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('creates, updates, and persists guest tasks only in browser storage', async () => {
    const { result, unmount } = renderHook(() => useWorkspace(null, undefined, 'Guest workspace'));
    let taskId = '';

    await act(async () => {
      const task = await result.current.createTask({
        title: 'Try the workspace',
        description: '',
        status: 'todo',
        priority: 'normal',
        due_date: '',
        goal_id: null,
        is_top_priority: false,
      });
      taskId = task.id;
    });

    await act(async () => {
      await result.current.updateTask(taskId, { status: 'in_progress' });
    });

    expect(result.current.tasks[0]?.status).toBe('in_progress');
    expect(readLocalWorkspace()?.tasks[0]?.status).toBe('in_progress');
    unmount();

    const reopened = renderHook(() => useWorkspace(null, undefined, 'Guest workspace'));
    expect(reopened.result.current.tasks[0]?.title).toBe('Try the workspace');
    expect(reopened.result.current.tasks[0]?.user_id).toBe('local-guest');

    act(() => reopened.result.current.clearDeviceCache());
    expect(reopened.result.current.tasks).toEqual([]);
    expect(readLocalWorkspace()).toBeNull();
  });
});
