import { useQuery } from '@tanstack/react-query';
import { findUsers, type User } from '@total-report/core-contract/client';
import { client } from '@/lib/api-client.js';

type Pending = {
  id: number;
  resolve: (user: User | null) => void;
  reject: (error: unknown) => void;
};

let pending: Pending[] = [];

async function flush() {
  const batch = pending;
  pending = [];
  const ids = [...new Set(batch.map(item => item.id))];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const chunk = ids.slice(offset, offset + 100);
    const chunkSet = new Set(chunk);
    const entries = batch.filter(item => chunkSet.has(item.id));
    void (async () => {
      try {
        const { data } = await findUsers({
          client,
          query: { id: chunk, limit: chunk.length, offset: 0 },
          throwOnError: true,
        });
        const users = new Map(data.items.map(user => [user.id, user]));
        for (const entry of entries) {
          entry.resolve(users.get(entry.id) ?? null);
        }
      } catch (error) {
        for (const entry of entries) {
          entry.reject(error);
        }
      }
    })();
  }
}

function loadUser(id: number): Promise<User | null> {
  return new Promise((resolve, reject) => {
    if (pending.length === 0) {
      setTimeout(() => void flush(), 0);
    }
    pending.push({ id, resolve, reject });
  });
}

export const useFindUser = (id: number | null | undefined) =>
  useQuery({
    queryKey: ['users', id],
    queryFn: () => (id == null ? Promise.resolve(null) : loadUser(id)),
    enabled: id != null,
    staleTime: 5 * 60 * 1000,
  });

export function userDisplayName(user: User): string {
  if (user.type === 'plugin') {
    return user.pluginId ?? user.name ?? `User ${user.id}`;
  }
  if (user.type === 'serviceAccount') {
    return user.name || `Service account ${user.id}`;
  }
  return user.name || user.email || `User ${user.id}`;
}
