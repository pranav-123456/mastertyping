import { eq } from 'drizzle-orm';
import { db } from '../db';
import { userAchievements, type UserRow } from '../db/schema';
import { normalizeStats, type PrivateUser, type PublicUser, type UnlockedAchievement } from '../shared';

export function toPublicUser(u: UserRow): PublicUser {
  return {
    id: u.id,
    username: u.username,
    avatar: u.avatar,
    avatarColor: u.avatarColor,
    bio: u.bio,
    country: u.country,
    xp: u.xp,
    level: u.level,
    bestWpm: u.bestWpm,
    rating: u.rating,
    testsCompleted: u.testsCompleted,
    createdAt: u.createdAt.toISOString(),
  };
}

export async function listAchievements(userId: string): Promise<UnlockedAchievement[]> {
  const rows = await db
    .select({ id: userAchievements.achievementId, unlockedAt: userAchievements.unlockedAt })
    .from(userAchievements)
    .where(eq(userAchievements.userId, userId));
  return rows.map((r) => ({ id: r.id, unlockedAt: r.unlockedAt.toISOString() }));
}

export async function toPrivateUser(u: UserRow): Promise<PrivateUser> {
  return {
    ...toPublicUser(u),
    email: u.email,
    stats: normalizeStats(u.stats),
    achievements: await listAchievements(u.id),
  };
}
